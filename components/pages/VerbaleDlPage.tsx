"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import type { CantiereApp, Salvataggio } from "@/lib/sopralluoghi/archivio";
import { apriVerbaleDl, type ArchivioDl } from "@/lib/verbaliDl/archivio";

const TESTO: Record<Salvataggio, string> = {
  salvato: "Salvato",
  salvo: "Salvo…",
  fuori: "Non salvato online: resta su questo dispositivo, riprovo",
  conflitto: "Modificato su un altro dispositivo: ricarica la pagina",
};

type Props = {
  c: CantiereApp;
  verbaleId: string;
  user: unknown;
  authUser: { id: string };
  onLogout: (() => void) | null;
  setPage: (p: string) => void;
};

/** Verbale di sopralluogo della direzione lavori: apre un verbale, il motore lo disegna. */
export function VerbaleDlPage({ c, verbaleId, user, authUser, onLogout, setPage }: Props) {
  const posto = useRef<HTMLDivElement | null>(null);
  const cantiere = useRef(c);
  const vai = useRef(setPage);
  const archivio = useRef<ArchivioDl | null>(null);
  const [giro, setGiro] = useState(0);
  const [fase, setFase] = useState<"carico" | "pronto" | "conflitto" | "errore">("carico");
  const [errore, setErrore] = useState("");
  const ricarica = useCallback(() => {
    setErrore("");
    setFase("carico");
    setGiro(g => g + 1);
  }, []);
  useEffect(() => {
    vai.current = setPage;
  }, [setPage]);

  useEffect(() => {
    let vivo = true;
    let mio: ArchivioDl | null = null;
    let motore: { chiudi: () => void } | null = null;
    const dove = posto.current;
    const esci = (e: BeforeUnloadEvent) => {
      if (mio?.daSalvare()) e.preventDefault();
    };
    window.addEventListener("beforeunload", esci);
    (async () => {
      try {
        let radice: ShadowRoot | null = null;
        const [a, { avviaMotoreDl, TELAIO, STILE_DL }, { STILE }] = await Promise.all([
          apriVerbaleDl(verbaleId, cantiere.current, authUser.id, {
            salvataggio: s => {
              const x = radice?.getElementById("salv");
              if (x) x.textContent = TESTO[s];
            },
            ricarica: () => vivo && ricarica(),
          }),
          import("@/lib/verbaliDl/motore"),
          import("@/lib/sopralluoghi/stile"),
        ]);
        mio = a;
        if (!vivo || !dove) return void a.chiudi();
        archivio.current = a;
        if (a.conflitto) return setFase("conflitto");
        const ospite = document.createElement("div");
        dove.replaceChildren(ospite);
        radice = ospite.attachShadow({ mode: "open" });
        radice.innerHTML = `<style>${STILE}${STILE_DL}</style><div class="corpo">${TELAIO}</div>`;
        radice.getElementById("salv")!.textContent = TESTO.salvato;
        motore = avviaMotoreDl(radice, { ...a, esci: () => vai.current("cantiere") });
        setFase("pronto");
      } catch (e) {
        if (!vivo) return;
        setErrore(e instanceof Error ? e.message : "Verbale non disponibile.");
        setFase("errore");
      }
    })();
    return () => {
      vivo = false;
      window.removeEventListener("beforeunload", esci);
      motore?.chiudi();
      void mio?.chiudi();
      dove?.replaceChildren();
    };
  }, [authUser.id, verbaleId, giro, ricarica]);

  return (
    <div className="sopr-page">
      <AppHeader
        actions={null}
        user={user}
        authUser={authUser}
        onLogout={onLogout}
        breadcrumb={
          <span className="app-header-crumb">
            <button type="button" className="app-header-crumb-link" onClick={() => setPage("dashboard")}>
              Dashboard
            </button>
            <span className="app-header-crumb-sep">/</span>
            <button type="button" className="app-header-crumb-link" onClick={() => setPage("cantiere")}>
              {c.nome}
            </button>
            <span className="app-header-crumb-sep">/</span>
            <span className="app-header-crumb-current">Verbale direzione lavori</span>
          </span>
        }
      />
      <div className="sopr-shell">
        <button type="button" className="sopr-back" onClick={() => setPage("cantiere")}>
          ← Torna al cantiere
        </button>
        {fase === "carico" ? <p className="sopr-box">Caricamento…</p> : null}
        {fase === "errore" ? (
          <div className="sopr-box">
            <p role="alert">{errore}</p>
            <button type="button" className="sopr-btn" onClick={ricarica}>
              Riprova
            </button>
          </div>
        ) : null}
        {fase === "conflitto" ? (
          <div className="sopr-box">
            <h1>Due versioni della stessa bozza</h1>
            <p>
              Su questo dispositivo ci sono modifiche mai salvate online, ma nel frattempo il verbale è cambiato altrove.
              Scegli quale tenere: l&apos;altra va persa.
            </p>
            <button type="button" className="sopr-btn" onClick={() => void archivio.current?.risolviConflitto("salvata")}>
              Tieni quella salvata online
            </button>
            <button type="button" className="sopr-btn sopr-ghost" onClick={() => void archivio.current?.risolviConflitto("dispositivo")}>
              Tieni quella di questo dispositivo
            </button>
          </div>
        ) : null}
        <div ref={posto} className="sopr-foglio" hidden={fase !== "pronto"} />
      </div>
      <style jsx>{`
        .sopr-page {
          min-height: 100vh;
          background: #f8fafc;
          color: #0f172a;
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        .sopr-shell {
          max-width: 860px;
          margin: 0 auto;
          padding: 16px 12px 0;
        }
        .sopr-back {
          min-height: 44px;
          border: 0;
          background: none;
          color: #475569;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
        }
        .sopr-foglio {
          background: #fff;
          border-radius: 16px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
        }
        .sopr-box {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 20px;
          line-height: 1.5;
        }
        .sopr-box h1 {
          margin: 0 0 6px;
          font-size: 20px;
          font-weight: 800;
        }
        .sopr-box [role="alert"] {
          color: #b91c1c;
          font-weight: 700;
          margin-top: 10px;
        }
        .sopr-btn {
          min-height: 44px;
          margin: 16px 10px 0 0;
          padding: 8px 18px;
          border: 1px solid #2563eb;
          border-radius: 12px;
          background: #2563eb;
          color: #fff;
          font-weight: 800;
          font-size: 14px;
          cursor: pointer;
        }
        .sopr-ghost {
          background: #fff;
          color: #2563eb;
        }
      `}</style>
    </div>
  );
}
