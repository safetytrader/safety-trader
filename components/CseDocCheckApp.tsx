// @ts-nocheck
"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { signOut, ensureApprovedSession } from "@/lib/auth";
import { formatHeaderPlanSub } from "@/lib/userProfile";
import { supabase } from "@/lib/supabaseClient";
import { getCantieriApp, replaceMaestranzeImpresa } from "@/lib/db";
import { removeFromStorage, STORAGE_KEYS } from "@/lib/storage";
import {

} from "@/lib/constants";
import {
  isExpired,
  isExpiringSoon,
} from "@/lib/utils";
import { BackButton } from "@/components/ui/BackButton";
import { Modal } from "@/components/ui/Modal";
import { Field } from "@/components/ui/Field";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExportMenu } from "@/components/export/ExportMenu";
import { DashboardPage } from "@/components/pages/DashboardPage";
import { CantierePage } from "@/components/pages/CantierePage";
import { ImpresaPage } from "@/components/pages/ImpresaPage";
import { SopralluoghiPage } from "@/components/pages/SopralluoghiPage";
import { VerbaleDlPage } from "@/components/pages/VerbaleDlPage";
import { emptyMaestranza, MaestranzaFormFields } from "@/components/impresa/MaestranzeTab";

// ── MAIN APP ──────────────────────────────────────────────────────────────────
function isMissingAuthSessionMessage(message) {
  const msg = (message ?? "").toLowerCase();
  return msg.includes("auth session missing") || msg.includes("session missing");
}

function headerUserFromAuth(authUser, userProfile) {
  if (!authUser) {
    return {
      nome: "",
      cognome: "",
      ruolo: "",
      email: "",
      initials: "ST",
      displayName: "",
      displaySub: "",
      plan: null,
      role: null,
    };
  }
  const m = authUser.user_metadata || {};
  const nome = String(m.nome ?? userProfile?.nome ?? "").trim();
  const cognome = String(m.cognome ?? userProfile?.cognome ?? "").trim();
  const email = String(authUser.email ?? userProfile?.email ?? "").trim();
  const fullName = [nome, cognome].filter(Boolean).join(" ");
  const displayName = fullName || email || "Utente";
  const displaySub = formatHeaderPlanSub(userProfile);

  let initials = "U";
  if (nome && cognome) initials = `${nome[0]}${cognome[0]}`.toUpperCase();
  else if (nome && nome.length >= 2) initials = nome.slice(0, 2).toUpperCase();
  else if (nome) initials = `${nome[0]}${(cognome[0] || nome[0])}`.toUpperCase();
  else if (cognome && cognome.length >= 2) initials = cognome.slice(0, 2).toUpperCase();
  else if (email) initials = `${email[0]}${email[1] || ""}`.toUpperCase();

  return {
    nome: nome || email.split("@")[0] || "Utente",
    cognome: cognome || "",
    ruolo: displaySub,
    email,
    initials,
    displayName,
    displaySub,
    plan: userProfile?.plan ?? null,
    role: userProfile?.role ?? null,
  };
}

export default function App() {
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState("dashboard");
  const [verbaleId, setVerbaleId] = useState(null);
  const [cantieri, setCantieri] = useState([]);
  const [authUser, setAuthUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const headerUser = useMemo(
    () => headerUserFromAuth(authUser, userProfile),
    [authUser, userProfile]
  );

  const loadCantieriForUser = useCallback(async auth => {
    if (!auth) {
      setCantieri([]);
      return;
    }
    try {
      const data = await getCantieriApp();
      setCantieri(data ?? []);
    } catch (err) {
      const message = err?.message || String(err);
      if (isMissingAuthSessionMessage(message)) {
        setCantieri([]);
      } else {
        console.error("Errore caricamento cantieri:", message);
        setCantieri([]);
      }
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const approved = await ensureApprovedSession();
        const auth = approved?.user ?? null;
        setAuthUser(auth);
        setUserProfile(approved?.profile ?? null);
        await loadCantieriForUser(auth);
      } catch (err) {
        setAuthUser(null);
        setUserProfile(null);
        setCantieri([]);
        if (typeof window !== "undefined") {
          const msg = err instanceof Error ? err.message : "";
          if (msg) sessionStorage.setItem("login_notice", msg);
        }
      } finally {
        setAuthChecked(true);
      }
    })();

    // Il callback NON deve attendere chiamate Supabase: dentro questo callback supabase-js tiene
    // il lock della sessione e una getUser() attesa qui blocca tutto ("Caricamento…" infinito
    // al ricaricamento della pagina da utente loggato). Si rimanda il lavoro al ciclo successivo.
    const handleAuthChange = async session => {
      try {
        if (!session?.user) {
          setAuthUser(null);
          setUserProfile(null);
          await loadCantieriForUser(null);
          setAuthChecked(true);
          return;
        }
        const approved = await ensureApprovedSession();
        const auth = approved?.user ?? null;
        setAuthUser(auth);
        setUserProfile(approved?.profile ?? null);
        await loadCantieriForUser(auth);
      } catch {
        setAuthUser(null);
        setUserProfile(null);
        setCantieri([]);
      } finally {
        setAuthChecked(true);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // La sessione iniziale è già gestita dal caricamento qui sopra
      if (event === "INITIAL_SESSION") return;
      setTimeout(() => {
        void handleAuthChange(session);
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, [loadCantieriForUser]);

  useEffect(() => {
    if (authChecked && !authUser) {
      router.replace("/login");
    }
  }, [authChecked, authUser, router]);

  const handleLogout = useCallback(async () => {
    try {
      await signOut();
    } catch (err) {
      console.error("Errore logout:", err?.message || err);
    }
    setAuthUser(null);
    setUserProfile(null);
    setCantieri([]);
    router.push("/login");
  }, [router]);

  const handleAiUsageComplete = useCallback(aiUsage => {
    if (!aiUsage) return;
    setUserProfile(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        api_credit_eur: Number(aiUsage.credit_after ?? prev.api_credit_eur ?? 0),
        api_spent_eur:
          Number(prev.api_spent_eur || 0) + Number(aiUsage.cost_eur || 0),
      };
    });
  }, []);
  
  useEffect(() => {
    // I dati dei cantieri (comprese le idoneità sanitarie) non vengono più copiati nel browser:
    // rimuove l'eventuale copia lasciata dalle versioni precedenti.
    removeFromStorage(STORAGE_KEYS.cantieri);
  }, []);
  const [activeCantiere, setActiveCantiere] = useState(null);
  const [activeImpresa, setActiveImpresa] = useState(null);
  const [activeTab, setActiveTab] = useState("upload");
  const [showNewCantiere, setShowNewCantiere] = useState(false);
  const [newCantiere, setNewCantiere] = useState({ nome: "", indirizzo: "", cse: "", dataInizio: "" });
  const [showNewImpresa, setShowNewImpresa] = useState(false);
  const [newImpresa, setNewImpresa] = useState({ nome: "", attivita: "" });
  const [showAddMaestra, setShowAddMaestra] = useState(false);
  const [newMaestranza, setNewMaestranza] = useState(emptyMaestranza());
  const [showExport, setShowExport] = useState(false);

  const updateImpresa = useCallback(
    (cid, iid, patch) =>
      setCantieri(prev =>
        prev.map(c =>
          c.id !== cid ? c : { ...c, imprese: c.imprese.map(i => (i.id !== iid ? i : { ...i, ...patch })) }
        )
      ),
    []
  );

  const getCantiere = id => cantieri.find(c => c.id === id);
  const getImpresa = (cid, iid) => getCantiere(cid)?.imprese.find(i => i.id === iid);

  const dc = (v, t) => {
    if (!v || v === "—") return <span className="text-slate-300">—</span>;
    if (v === "✓") return <span className="text-emerald-600 font-semibold">✓</span>;
    const exp = isExpired(v);
    const soon = isExpiringSoon(v);
    return (
      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${exp ? "bg-red-100 text-red-700" : soon ? "bg-amber-100 text-amber-700" : "text-slate-700"}`}>
        {v}
      </span>
    );
  };

  if (!authChecked) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#64748b",
          fontSize: 14,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        Caricamento…
      </div>
    );
  }

  if (!authUser) return null;

  // ══ DASHBOARD ═════════════════════════════════════════════════════════════
  if (page === "dashboard") return (
    <>
      <DashboardPage
        cantieri={cantieri}
        setCantieri={setCantieri}
        user={headerUser}
        newCantiere={newCantiere}
        setNewCantiere={setNewCantiere}
        showNewCantiere={showNewCantiere}
        setShowNewCantiere={setShowNewCantiere}
        setActiveCantiere={setActiveCantiere}
        setPage={setPage}
        authUser={authUser}
        onLogout={authUser ? handleLogout : null}
      />
    </>
  );

  // ══ CANTIERE ══════════════════════════════════════════════════════════════
  if (page === "cantiere" && activeCantiere) {
    const c = getCantiere(activeCantiere);
    if (!c) return null;
    return (
      <>
        <CantierePage
          c={c}
          setCantieri={setCantieri}
          user={headerUser}
          authUser={authUser}
          onLogout={authUser ? handleLogout : null}
          setPage={setPage}
          apriSopralluogo={id => {
            setVerbaleId(id ?? null);
            setPage("sopralluoghi");
          }}
          apriVerbaleDl={id => {
            setVerbaleId(id);
            setPage("verbale-dl");
          }}
          newImpresa={newImpresa}
          setNewImpresa={setNewImpresa}
          showNewImpresa={showNewImpresa}
          setShowNewImpresa={setShowNewImpresa}
          setActiveImpresa={setActiveImpresa}
          setActiveTab={setActiveTab}
        />
      </>
    );
  }

  // ══ SOPRALLUOGHI ══════════════════════════════════════════════════════════
  if (page === "sopralluoghi" && activeCantiere) {
    const c = getCantiere(activeCantiere);
    if (!c) return null;
    return (
      <SopralluoghiPage
        c={c}
        verbaleId={verbaleId}
        user={headerUser}
        authUser={authUser}
        onLogout={authUser ? handleLogout : null}
        setPage={setPage}
      />
    );
  }

  // ══ VERBALE DIREZIONE LAVORI ══════════════════════════════════════════════
  if (page === "verbale-dl" && activeCantiere && verbaleId) {
    const c = getCantiere(activeCantiere);
    if (!c) return null;
    return (
      <VerbaleDlPage
        c={c}
        verbaleId={verbaleId}
        user={headerUser}
        authUser={authUser}
        onLogout={authUser ? handleLogout : null}
        setPage={setPage}
      />
    );
  }

  // ══ IMPRESA ═══════════════════════════════════════════════════════════════
  if (page === "impresa" && activeCantiere && activeImpresa) {
    const c = getCantiere(activeCantiere), imp = getImpresa(activeCantiere, activeImpresa);
    if (!c || !imp) return null;
    return (
      <>
        <ImpresaPage
          c={c}
          imp={imp}
          user={headerUser}
          userProfile={userProfile}
          onAiUsageComplete={handleAiUsageComplete}
          authUser={authUser}
          onLogout={authUser ? handleLogout : null}
          activeCantiere={activeCantiere}
          activeImpresa={activeImpresa}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          setPage={setPage}
          setShowExport={setShowExport}
          showExport={showExport}
          setShowAddMaestra={setShowAddMaestra}
          updateImpresa={updateImpresa}
          dc={dc}
        />
        {showAddMaestra && <Modal title="Aggiungi maestranza" onClose={() => setShowAddMaestra(false)}><div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1"><MaestranzaFormFields form={newMaestranza} setForm={setNewMaestranza} /><PrimaryButton onClick={() => { const nuovaListaMaestranze = [...imp.maestranze, newMaestranza]; updateImpresa(activeCantiere, activeImpresa, { maestranze: nuovaListaMaestranze }); replaceMaestranzeImpresa(activeImpresa, nuovaListaMaestranze).catch(err => console.error("Errore salvataggio maestranze Supabase:", err?.message || err)); setNewMaestranza(emptyMaestranza()); setShowAddMaestra(false); }}>Aggiungi</PrimaryButton></div></Modal>}
      </>
    );
  }
  return null;
}
