"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { extractPdfPagesFromFile, type PdfPageText } from "@/lib/clientPdfText";
import { upsertChecklistImpresa } from "@/lib/db";
import { CHECKLIST_ITEMS } from "@/lib/constants";
import type { RisultatoIncroci } from "@/lib/crossCheck";
import { fileNameLooksLikePos } from "@/lib/likelyPosDocument";
import {
  POS_ENGINES,
  POS_EXCLUDED_IDS,
  POS_GROUPS,
  computeEsito,
  esitoLabel,
  esitoToCheck,
  type Esito,
  type Gravita,
  type Ruolo,
  type VoceVerifica,
} from "@/lib/posVerification";

type DocApp = { id: string | null; name: string; type: string; storagePath: string };

type ImpresaApp = {
  nome?: string;
  checks?: Record<string, string>;
  checkRefs?: Record<string, string>;
  note?: string;
  uploadedFiles?: DocApp[];
};

type Verifica = {
  id: string | null;
  ruolo: Ruolo;
  stato: "bozza" | "confermata";
  posFileName: string;
  voci: VoceVerifica[];
  esitoProposto: string | null;
  sintesi: string;
  osservazioni: string[];
  avvisi: string[];
  createdAt: string | null;
  model?: string | null;
  incroci?: RisultatoIncroci | null;
};

const MAX_POS_PAGES = 400;
const ESITI: { value: Esito; label: string }[] = [
  { value: "idoneo", label: "Presente e idoneo" },
  { value: "non_idoneo", label: "Presente, non idoneo" },
  { value: "assente", label: "Assente" },
  { value: "non_applicabile", label: "Non applicabile" },
];
const GRAVITA: { value: Gravita; label: string }[] = [
  { value: "bloccante", label: "Bloccante" },
  { value: "da_integrare", label: "Da integrare" },
  { value: "osservazione", label: "Osservazione" },
];
const ITEM_LABEL = Object.fromEntries(CHECKLIST_ITEMS.map(i => [i.id, i.label]));

async function authToken() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Sessione scaduta: rientra nell'app.");
  return session.access_token;
}

async function callStep(payload: Record<string, unknown>) {
  const token = await authToken();
  const res = await fetch("/api/verify-pos", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || !data.ok) throw new Error(String(data.error || `Errore ${res.status}`));
  return data;
}

async function withRetry<T>(fn: () => Promise<T>, tries = 2): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i += 1) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      const msg = err instanceof Error ? err.message : "";
      if (/credito|piano free|non autorizzato|sessione/i.test(msg)) break;
    }
  }
  throw last;
}

function rowToVerifica(row: Record<string, unknown>): Verifica {
  const items = (row.items || {}) as Record<string, VoceVerifica>;
  const team = (row.team || {}) as Record<string, unknown>;
  return {
    id: String(row.id),
    ruolo: row.ruolo === "affidataria" ? "affidataria" : "cse",
    stato: row.stato === "confermata" ? "confermata" : "bozza",
    posFileName: String(row.pos_file_name || ""),
    voci: CHECKLIST_ITEMS.filter(i => !POS_EXCLUDED_IDS.includes(i.id))
      .map(i => items[i.id])
      .filter(Boolean),
    esitoProposto: (row.esito as string) || (row.esito_proposto as string) || null,
    sintesi: String(row.sintesi || ""),
    osservazioni: Array.isArray(team.osservazioni_generali) ? team.osservazioni_generali.map(String) : [],
    avvisi: Array.isArray(row.warnings) ? (row.warnings as unknown[]).map(String) : [],
    createdAt: (row.created_at as string) || null,
    model: (row.model as string) || null,
    incroci: (team.incroci as RisultatoIncroci) || null,
  };
}

export function PosVerificaPanel({
  imp,
  impresaId,
  cantiereId,
  updateImpresa,
}: {
  imp: ImpresaApp;
  impresaId: string;
  cantiereId: string;
  updateImpresa: (cid: string, iid: string, patch: Record<string, unknown>) => void;
}) {
  const pdfDocs = useMemo(
    () => (imp.uploadedFiles || []).filter(d => /pdf/i.test(d.type || "") || /\.pdf$/i.test(d.name || "")),
    [imp.uploadedFiles]
  );
  const defaultDoc = useMemo(
    () => pdfDocs.find(d => fileNameLooksLikePos(d.name)) || pdfDocs[0] || null,
    [pdfDocs]
  );

  const [ruolo, setRuolo] = useState<Ruolo>("cse");
  const [motore, setMotore] = useState<string>(POS_ENGINES[0].id);
  const [docId, setDocId] = useState<string>("");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [verifica, setVerifica] = useState<Verifica | null>(null);
  const [progress, setProgress] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPsc, setHasPsc] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  // Risultati parziali della verifica in corso: se un passaggio fallisce, "Riprendi" rifà solo quello
  const partialRef = useRef<{
    key: string;
    gruppi: Record<string, { voci: VoceVerifica[]; avvisi: string[]; figure?: unknown }>;
    validate?: VoceVerifica[];
    costo: number;
  } | null>(null);
  const [canResume, setCanResume] = useState(false);

  useEffect(() => {
    if (!docId && defaultDoc?.id) setDocId(defaultDoc.id);
  }, [defaultDoc, docId]);

  const loadLatest = useCallback(async () => {
    const { data } = await supabase
      .from("pos_verifiche")
      .select("*")
      .eq("impresa_id", impresaId)
      .order("created_at", { ascending: false })
      .limit(1);
    if (data?.[0]) {
      const v = rowToVerifica(data[0] as Record<string, unknown>);
      setVerifica(v);
      setRuolo(v.ruolo);
    } else {
      setVerifica(null);
    }
    const { data: psc } = await supabase
      .from("cantiere_psc")
      .select("file_name")
      .eq("cantiere_id", cantiereId)
      .maybeSingle();
    setHasPsc(Boolean(psc));
  }, [impresaId, cantiereId]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  const log = (line: string) => setProgress(p => [...p, line]);

  async function readPos(): Promise<{ pages: PdfPageText[]; name: string; documentId: string | null }> {
    if (localFile) {
      return { pages: await extractPdfPagesFromFile(localFile, MAX_POS_PAGES), name: localFile.name, documentId: null };
    }
    const doc = pdfDocs.find(d => d.id === docId);
    if (!doc) throw new Error("Scegli il POS da verificare.");
    const { data, error: err } = await supabase.storage.from("documents").download(doc.storagePath);
    if (err || !data) throw new Error("Impossibile scaricare il POS dall'archivio.");
    const file = new File([data], doc.name, { type: "application/pdf" });
    return { pages: await extractPdfPagesFromFile(file, MAX_POS_PAGES), name: doc.name, documentId: doc.id };
  }

  async function run() {
    setError(null);
    setProgress([]);
    setRunning(true);
    setCanResume(false);
    try {
      log("Lettura del POS…");
      const pos = await readPos();
      if (!pos.pages.length) {
        throw new Error("Il POS non contiene testo leggibile (probabilmente è una scansione). Serve un PDF testuale.");
      }
      log(`POS letto: ${pos.pages.length} pagine con testo.`);

      const base = { impresaId, ruolo, motore, posFileName: pos.name, posPages: pos.pages, documentId: pos.documentId };
      const key = `${pos.documentId || pos.name}|${ruolo}|${motore}|${pos.pages.length}`;
      if (!partialRef.current || partialRef.current.key !== key) {
        partialRef.current = { key, gruppi: {}, costo: 0 };
      }
      const partial = partialRef.current;

      log("1/3 Tecnico della sicurezza: valutazione delle voci…");
      const queue = POS_GROUPS.filter(g => {
        if (partial.gruppi[g.id]) {
          log(`   ✓ ${g.label} (già fatto)`);
          return false;
        }
        return true;
      });
      let primoErrore: unknown = null;
      // Il primo gruppo parte da solo: scrive il POS nella cache del modello,
      // così i gruppi successivi lo rileggono a costo ridotto.
      const runGroup = async (g: (typeof POS_GROUPS)[number]) => {
        try {
          const data = await withRetry(() => callStep({ ...base, step: "tecnico", groupId: g.id }));
          partial.gruppi[g.id] = {
            voci: (data.voci as VoceVerifica[]) || [],
            avvisi: (data.avvisi as string[]) || [],
            figure: data.figure || null,
          };
          partial.costo += Number(data.costoEur) || 0;
          log(`   ✓ ${g.label}`);
        } catch (err) {
          primoErrore = primoErrore || err;
          log(`   ✗ ${g.label}: ${err instanceof Error ? err.message : "errore"}`);
        }
      };
      // Parte per primo un gruppo che usa il PSC: scrive in cache POS e PSC insieme
      const iPsc = queue.findIndex(g => g.usaPsc);
      if (iPsc > 0) queue.unshift(queue.splice(iPsc, 1)[0]);
      if (queue.length) await runGroup(queue.shift()!);
      const workers = Array.from({ length: 3 }, async () => {
        while (queue.length) await runGroup(queue.shift()!);
      });
      await Promise.all(workers);
      if (primoErrore) throw primoErrore;

      const voci = POS_GROUPS.flatMap(g => partial.gruppi[g.id]?.voci || []);
      const avvisi = POS_GROUPS.flatMap(g => partial.gruppi[g.id]?.avvisi || []);
      const ordinate = CHECKLIST_ITEMS.map(i => voci.find(v => v.id === i.id)).filter(Boolean) as VoceVerifica[];

      if (!partial.validate) {
        log("2/3 Validatore: ricontrollo degli esiti sulle pagine citate…");
        const val = await withRetry(() => callStep({ ...base, step: "validatore", voci: ordinate }));
        partial.validate = (val.voci as VoceVerifica[]) || ordinate;
        partial.costo += Number(val.costoEur) || 0;
      } else {
        log("2/3 Validatore: già fatto");
      }
      const val = { voci: partial.validate };
      let costo = partial.costo;

      log("3/3 Tecnico ASL: rilettura da organo di vigilanza…");
      const asl = await withRetry(() =>
        callStep({
          ...base,
          step: "asl",
          voci: val.voci,
          figurePos: Object.values(partial.gruppi).map(g => g.figure).find(Boolean) || null,
          avvisi: [...new Set(avvisi)],
          costoPrecedenteEur: costo,
        })
      );
      costo += Number(asl.costoEur) || 0;
      log(`Verifica completata. Costo AI: € ${costo.toFixed(3).replace(".", ",")}`);
      partialRef.current = null;

      setVerifica({
        id: (asl.verificaId as string) || null,
        ruolo,
        stato: "bozza",
        posFileName: pos.name,
        voci: (asl.voci as VoceVerifica[]) || [],
        esitoProposto: (asl.esitoProposto as string) || null,
        sintesi: String(asl.sintesi || ""),
        osservazioni: (asl.osservazioniGenerali as string[]) || [],
        avvisi: [...new Set([...avvisi, ...(((asl.incroci as RisultatoIncroci | null)?.avvisi) || [])])],
        incroci: (asl.incroci as RisultatoIncroci) || null,
        createdAt: new Date().toISOString(),
        model: motore,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifica non riuscita.");
      setCanResume(Boolean(partialRef.current));
    } finally {
      setRunning(false);
    }
  }

  function editVoce(id: string, patch: Partial<VoceVerifica>) {
    setVerifica(v => {
      if (!v) return v;
      const voci = v.voci.map(x => {
        if (x.id !== id) return x;
        const next = { ...x, ...patch };
        const problematica = next.esito === "non_idoneo" || next.esito === "assente";
        if (!problematica) next.gravita = null;
        else if (!next.gravita) next.gravita = "da_integrare";
        return next;
      });
      return { ...v, voci, stato: "bozza" };
    });
  }

  async function conferma() {
    if (!verifica) return;
    setSaving(true);
    setError(null);
    try {
      const checks = { ...(imp.checks || {}) };
      const checkRefs = { ...(imp.checkRefs || {}) };
      for (const v of verifica.voci) {
        checks[v.id] = esitoToCheck(v.esito);
        const pagine = [...new Set(v.evidenze.filter(e => e.riscontrata && e.pagina).map(e => e.pagina))];
        if (pagine.length) checkRefs[v.id] = `p. ${pagine.join(", ")}`;
        else delete checkRefs[v.id];
      }
      await upsertChecklistImpresa(impresaId, checks, imp.note ?? "", checkRefs);
      const esito = computeEsito([...verifica.voci, ...(verifica.incroci?.rilievi || [])]);
      if (verifica.id) {
        const { error: err } = await supabase
          .from("pos_verifiche")
          .update({
            items: Object.fromEntries(verifica.voci.map(v => [v.id, v])),
            esito,
            stato: "confermata",
            confermata_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", verifica.id);
        if (err) throw new Error(err.message);
      }
      updateImpresa(cantiereId, impresaId, { checks, checkRefs });
      setVerifica({ ...verifica, stato: "confermata", esitoProposto: esito });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Salvataggio non riuscito.");
    } finally {
      setSaving(false);
    }
  }

  const esitoCorrente = verifica ? computeEsito([...verifica.voci, ...(verifica.incroci?.rilievi || [])]) : null;
  const conteggi = useMemo(() => {
    const out = { idoneo: 0, non_idoneo: 0, assente: 0, non_applicabile: 0, bloccanti: 0 };
    for (const v of verifica?.voci || []) {
      out[v.esito] += 1;
      if (v.gravita === "bloccante" && v.esito !== "idoneo" && v.esito !== "non_applicabile") out.bloccanti += 1;
    }
    return out;
  }, [verifica]);

  return (
    <section className="pv-card">
      <header className="pv-head">
        <div>
          <span className="pv-eyebrow">Verifica approfondita</span>
          <h2 className="pv-title">Verifica del POS — Allegato XV, punto 3.2.1</h2>
          <p className="pv-sub">
            Lettura completa del POS e confronto con il PSC del cantiere, in tre passaggi: Tecnico della
            sicurezza, Validatore, Tecnico ASL. Ogni voce resta da confermare.
          </p>
        </div>
      </header>

      <div className="pv-controls">
        <label className="pv-field">
          <span>Verifica come</span>
          <select value={ruolo} onChange={e => setRuolo(e.target.value as Ruolo)} disabled={running}>
            <option value="cse">CSE — idoneità (art. 92)</option>
            <option value="affidataria">Impresa affidataria — congruenza (art. 97)</option>
          </select>
        </label>
        <label className="pv-field">
          <span>Motore AI</span>
          <select value={motore} onChange={e => setMotore(e.target.value)} disabled={running}>
            {POS_ENGINES.map(m => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="pv-field pv-field-wide">
          <span>POS da verificare</span>
          {localFile ? (
            <div className="pv-local">
              <strong>{localFile.name}</strong>
              <button type="button" className="pv-link" onClick={() => setLocalFile(null)} disabled={running}>
                usa un documento caricato
              </button>
            </div>
          ) : (
            <select value={docId} onChange={e => setDocId(e.target.value)} disabled={running || !pdfDocs.length}>
              {!pdfDocs.length ? <option value="">Nessun PDF caricato per questa impresa</option> : null}
              {pdfDocs.map(d => (
                <option key={d.id || d.name} value={d.id || ""}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            hidden
            onChange={e => setLocalFile(e.target.files?.[0] || null)}
          />
          {!localFile ? (
            <button type="button" className="pv-link" onClick={() => fileRef.current?.click()} disabled={running}>
              oppure scegli un file dal computer
            </button>
          ) : null}
        </label>
        <button
          type="button"
          className="pv-btn"
          onClick={() => void run()}
          disabled={running || (!localFile && !docId)}
        >
          {running ? "Verifica in corso…" : canResume ? "Riprendi verifica" : verifica ? "Nuova verifica" : "Avvia verifica"}
        </button>
      </div>

      {hasPsc === false ? (
        <p className="pv-warn">
          PSC del cantiere non caricato: le voci g1 e h1 (misure integrative e procedure richieste dal PSC) non
          potranno essere confrontate con il PSC. Caricalo dalla pagina del cantiere.
        </p>
      ) : null}
      <p className="pv-note">
        Costo indicativo: {POS_ENGINES.find(m => m.id === motore)?.costo}; cresce con la lunghezza del POS. Durata: 2–5 minuti.
      </p>

      {progress.length ? (
        <pre className="pv-progress">{progress.join("\n")}</pre>
      ) : null}
      {error ? <p className="pv-error">{error}</p> : null}

      {verifica ? (
        <div className="pv-result">
          <div className={`pv-esito pv-esito-${esitoCorrente}`}>
            <div>
              <span className="pv-esito-label">
                {verifica.stato === "confermata" ? "Esito confermato" : "Esito proposto (da confermare)"}
              </span>
              <strong className="pv-esito-value">{esitoLabel(esitoCorrente, verifica.ruolo)}</strong>
              <span className="pv-esito-meta">
                {verifica.posFileName}
                {verifica.createdAt ? ` · ${new Date(verifica.createdAt).toLocaleString("it-IT")}` : ""}
                {verifica.model ? ` · ${POS_ENGINES.find(m => m.id === verifica.model)?.label.split(" — ")[0] || verifica.model}` : ""}
              </span>
            </div>
            <div className="pv-counts">
              <span>{conteggi.idoneo} idonee</span>
              <span>{conteggi.non_idoneo} non idonee</span>
              <span>{conteggi.assente} assenti</span>
              <span>{conteggi.non_applicabile} n.a.</span>
              <span className="pv-count-block">{conteggi.bloccanti} bloccanti</span>
            </div>
          </div>

          {verifica.sintesi ? <p className="pv-sintesi">{verifica.sintesi}</p> : null}
          <p className="pv-note">
            Voci g2 (PiMUS) e lettera l (formazione) escluse dalla verifica del POS: sono documenti a parte. La formazione si valuta sugli attestati
            nella scheda Maestranze e la conferma non modifica queste voci.
          </p>
          {verifica.incroci ? (
            <div className="pv-box">
              <strong>Verifica incrociata delle figure (POS, DVR, nomine, attestati, idoneità)</strong>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, marginTop: 6 }}>
                <thead>
                  <tr>
                    {["Figura", "POS", "DVR", "Nomina / visura", "Formazione", "Esito"].map(h => (
                      <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #cbd5e1", padding: "4px 6px" }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {verifica.incroci.righe.map(r => (
                    <tr key={r.figura}>
                      <td style={{ padding: "4px 6px", fontWeight: 600 }}>{r.label}</td>
                      <td style={{ padding: "4px 6px" }}>{r.pos}</td>
                      <td style={{ padding: "4px 6px" }}>{r.dvr}</td>
                      <td style={{ padding: "4px 6px" }}>{r.nomina}</td>
                      <td style={{ padding: "4px 6px" }}>{r.formazione}</td>
                      <td
                        style={{
                          padding: "4px 6px",
                          fontWeight: 700,
                          color: r.esito === "coerente" ? "#047857" : r.esito === "incongruente" ? "#b91c1c" : "#b45309",
                        }}
                      >
                        {r.esito === "coerente" ? "Coerente" : r.esito === "incongruente" ? "Incongruente" : "Incompleto"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {verifica.incroci.rilievi.length ? (
                <ul style={{ marginTop: 8 }}>
                  {verifica.incroci.rilievi.map(r => (
                    <li key={r.id}>
                      <strong>
                        [{r.gravita === "bloccante" ? "Bloccante" : r.gravita === "osservazione" ? "Osservazione" : "Da integrare"}] {r.label}
                      </strong>
                      : {r.rilievo}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ marginTop: 6 }}>Nessuna incongruenza tra i documenti.</p>
              )}
            </div>
          ) : null}
          {verifica.osservazioni.length ? (
            <div className="pv-box">
              <strong>Osservazioni generali sul documento</strong>
              <ul>
                {verifica.osservazioni.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {verifica.avvisi.length ? (
            <div className="pv-box pv-box-warn">
              <strong>Limiti della verifica</strong>
              <ul>
                {verifica.avvisi.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="pv-voci">
            {verifica.voci.map(v => {
              const problematica = v.esito === "non_idoneo" || v.esito === "assente";
              return (
                <article key={v.id} className={`pv-voce pv-voce-${v.esito}`}>
                  <div className="pv-voce-head">
                    <span className="pv-voce-id">{v.id}</span>
                    <span className="pv-voce-label">{ITEM_LABEL[v.id]}</span>
                    <select
                      value={v.esito}
                      onChange={e => editVoce(v.id, { esito: e.target.value as Esito })}
                      disabled={saving}
                    >
                      {ESITI.map(o => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    {problematica ? (
                      <select
                        value={v.gravita || "da_integrare"}
                        onChange={e => editVoce(v.id, { gravita: e.target.value as Gravita })}
                        disabled={saving}
                      >
                        {GRAVITA.map(o => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>

                  {v.evidenze?.length ? (
                    <ul className="pv-evidenze">
                      {v.evidenze.map((e, i) => (
                        <li key={i} className={e.riscontrata === false ? "pv-ev-ko" : ""}>
                          <span className="pv-ev-page">p. {e.pagina ?? "?"}</span> «{e.estratto}»
                          {e.riscontrata === false ? <em> — estratto non trovato nel testo, verificare</em> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {v.evidenza_non_riscontrata ? (
                    <p className="pv-flag">Nessuna evidenza verificata nel testo: controlla questa voce sul POS.</p>
                  ) : null}
                  {v.motivazione ? <p className="pv-mot">{v.motivazione}</p> : null}

                  {problematica ? (
                    <div className="pv-rilievo">
                      <label>
                        <span>Rilievo</span>
                        <textarea
                          value={v.rilievo || ""}
                          onChange={e => editVoce(v.id, { rilievo: e.target.value })}
                          rows={2}
                          disabled={saving}
                        />
                      </label>
                      <label>
                        <span>Integrazione richiesta all&apos;impresa</span>
                        <textarea
                          value={v.integrazione || ""}
                          onChange={e => editVoce(v.id, { integrazione: e.target.value })}
                          rows={2}
                          disabled={saving}
                        />
                      </label>
                      <span className="pv-rif">{v.riferimento}</span>
                    </div>
                  ) : null}

                  {v.nota_validatore || v.nota_asl ? (
                    <details className="pv-team">
                      <summary>Note del team</summary>
                      {v.nota_validatore ? <p><strong>Validatore:</strong> {v.nota_validatore}</p> : null}
                      {v.nota_asl ? <p><strong>Tecnico ASL:</strong> {v.nota_asl}</p> : null}
                    </details>
                  ) : null}
                </article>
              );
            })}
          </div>

          <div className="pv-footer">
            <span>
              Confermando, gli esiti aggiornano le voci a–i della checklist (idoneo = SÌ, non idoneo / assente =
              NO, non applicabile = N.A.) con i riferimenti di pagina. Le voci g2 e l restano invariate.
            </span>
            <button type="button" className="pv-btn" onClick={() => void conferma()} disabled={saving || running}>
              {saving ? "Salvataggio…" : verifica.stato === "confermata" ? "Salva modifiche" : "Conferma verifica"}
            </button>
          </div>
        </div>
      ) : null}

      <style jsx>{`
        .pv-card {
          margin-bottom: 18px;
          padding: 20px;
          border: 1px solid #e2e8f0;
          border-radius: 22px;
          background: #fff;
          box-shadow: 0 12px 34px rgba(15, 23, 42, 0.06);
        }
        .pv-eyebrow {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #2563eb;
        }
        .pv-title {
          margin: 4px 0 0;
          font-size: 19px;
          font-weight: 900;
          color: #0f172a;
        }
        .pv-sub {
          margin: 6px 0 0;
          font-size: 13px;
          color: #64748b;
          max-width: 760px;
        }
        .pv-controls {
          margin-top: 16px;
          display: flex;
          gap: 12px;
          align-items: flex-end;
          flex-wrap: wrap;
        }
        .pv-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-size: 12px;
          font-weight: 800;
          color: #334155;
        }
        .pv-field-wide {
          flex: 1;
          min-width: 260px;
        }
        select,
        textarea {
          border: 1px solid #dbe3ef;
          border-radius: 12px;
          padding: 8px 10px;
          font-size: 13px;
          font-family: inherit;
          background: #fff;
          color: #0f172a;
        }
        textarea {
          width: 100%;
          box-sizing: border-box;
          resize: vertical;
        }
        .pv-local {
          display: flex;
          gap: 10px;
          align-items: center;
          font-size: 13px;
          font-weight: 600;
        }
        .pv-link {
          align-self: flex-start;
          border: 0;
          background: none;
          padding: 0;
          color: #2563eb;
          font-size: 12px;
          font-weight: 700;
          text-decoration: underline;
          cursor: pointer;
        }
        .pv-btn {
          height: 40px;
          padding: 0 18px;
          border: 0;
          border-radius: 12px;
          background: #2563eb;
          color: #fff;
          font-weight: 900;
          font-size: 13px;
          cursor: pointer;
        }
        .pv-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .pv-warn,
        .pv-error {
          margin: 12px 0 0;
          padding: 10px 12px;
          border-radius: 12px;
          font-size: 13px;
        }
        .pv-warn {
          background: #fffbeb;
          border: 1px solid #fde68a;
          color: #92400e;
        }
        .pv-error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
          font-weight: 700;
        }
        .pv-note {
          margin: 8px 0 0;
          font-size: 12px;
          color: #64748b;
        }
        .pv-progress {
          margin: 12px 0 0;
          padding: 12px;
          border-radius: 12px;
          background: #0f172a;
          color: #e2e8f0;
          font-size: 12px;
          line-height: 1.6;
          white-space: pre-wrap;
        }
        .pv-result {
          margin-top: 18px;
        }
        .pv-esito {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          padding: 16px;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
        }
        .pv-esito-idoneo {
          background: #f0fdf4;
          border-color: #bbf7d0;
        }
        .pv-esito-idoneo_con_prescrizioni {
          background: #fffbeb;
          border-color: #fde68a;
        }
        .pv-esito-non_idoneo {
          background: #fef2f2;
          border-color: #fecaca;
        }
        .pv-esito-label {
          display: block;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #64748b;
        }
        .pv-esito-value {
          display: block;
          margin-top: 4px;
          font-size: 20px;
          font-weight: 900;
          color: #0f172a;
        }
        .pv-esito-meta {
          display: block;
          margin-top: 4px;
          font-size: 12px;
          color: #64748b;
        }
        .pv-counts {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          align-items: center;
          font-size: 12px;
          font-weight: 700;
          color: #334155;
        }
        .pv-counts span {
          padding: 5px 9px;
          border-radius: 999px;
          background: #fff;
          border: 1px solid #e2e8f0;
        }
        .pv-counts .pv-count-block {
          color: #b91c1c;
          border-color: #fecaca;
        }
        .pv-sintesi {
          margin: 12px 0 0;
          font-size: 14px;
          line-height: 1.55;
          color: #0f172a;
        }
        .pv-box {
          margin-top: 12px;
          padding: 12px 14px;
          border-radius: 14px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          font-size: 13px;
        }
        .pv-box ul {
          margin: 6px 0 0;
          padding-left: 18px;
        }
        .pv-box-warn {
          background: #fffbeb;
          border-color: #fde68a;
        }
        .pv-voci {
          margin-top: 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .pv-voce {
          padding: 12px 14px;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          border-left-width: 5px;
        }
        .pv-voce-idoneo {
          border-left-color: #10b981;
        }
        .pv-voce-non_idoneo {
          border-left-color: #f59e0b;
        }
        .pv-voce-assente {
          border-left-color: #ef4444;
        }
        .pv-voce-non_applicabile {
          border-left-color: #94a3b8;
        }
        .pv-voce-head {
          display: flex;
          gap: 10px;
          align-items: center;
          flex-wrap: wrap;
        }
        .pv-voce-id {
          font-weight: 900;
          font-size: 12px;
          color: #2563eb;
          text-transform: uppercase;
        }
        .pv-voce-label {
          flex: 1;
          min-width: 200px;
          font-weight: 700;
          font-size: 13px;
          color: #0f172a;
        }
        .pv-evidenze {
          margin: 8px 0 0;
          padding-left: 18px;
          font-size: 12.5px;
          color: #334155;
        }
        .pv-ev-page {
          font-weight: 800;
          color: #0f172a;
        }
        .pv-ev-ko {
          color: #b45309;
        }
        .pv-flag {
          margin: 6px 0 0;
          font-size: 12px;
          font-weight: 700;
          color: #b45309;
        }
        .pv-mot {
          margin: 6px 0 0;
          font-size: 12.5px;
          color: #475569;
        }
        .pv-rilievo {
          margin-top: 8px;
          display: grid;
          gap: 8px;
        }
        .pv-rilievo label {
          display: flex;
          flex-direction: column;
          gap: 4px;
          font-size: 11px;
          font-weight: 800;
          color: #334155;
        }
        .pv-rif {
          font-size: 11px;
          color: #64748b;
        }
        .pv-team {
          margin-top: 8px;
          font-size: 12px;
          color: #475569;
        }
        .pv-team summary {
          cursor: pointer;
          font-weight: 700;
        }
        .pv-footer {
          margin-top: 16px;
          display: flex;
          gap: 12px;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          font-size: 12px;
          color: #64748b;
        }
      `}</style>
    </section>
  );
}
