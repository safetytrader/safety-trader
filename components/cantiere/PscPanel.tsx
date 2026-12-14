"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { extractPdfPagesFromFile } from "@/lib/clientPdfText";

type PscInfo = { file_name: string; page_count: number; uploaded_at: string } | null;

const MAX_PSC_PAGES = 800;

/** PSC del cantiere: caricato una volta, usato da tutte le verifiche POS delle imprese del cantiere. */
export function PscPanel({ cantiereId }: { cantiereId: string }) {
  const [psc, setPsc] = useState<PscInfo>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from("cantiere_psc")
      .select("file_name, page_count, uploaded_at")
      .eq("cantiere_id", cantiereId)
      .maybeSingle();
    if (err) setError("Impossibile leggere il PSC del cantiere.");
    setPsc((data as PscInfo) || null);
    setLoading(false);
  }, [cantiereId]);

  useEffect(() => {
    if (cantiereId) void load();
  }, [cantiereId, load]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      setBusy("Lettura del PSC in corso…");
      const pages = await extractPdfPagesFromFile(file, MAX_PSC_PAGES);
      if (!pages.length) {
        setError("Il PDF non contiene testo leggibile (probabilmente è una scansione). Serve un PSC in PDF testuale.");
        return;
      }
      setBusy(`Salvataggio di ${pages.length} pagine…`);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessione scaduta.");
      const { error: err } = await supabase.from("cantiere_psc").upsert(
        {
          cantiere_id: cantiereId,
          user_id: user.id,
          file_name: file.name,
          page_count: pages.length,
          pages,
          uploaded_at: new Date().toISOString(),
        },
        { onConflict: "cantiere_id" }
      );
      if (err) throw new Error(err.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Caricamento del PSC non riuscito.");
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onRemove() {
    setError(null);
    setBusy("Rimozione…");
    const { error: err } = await supabase.from("cantiere_psc").delete().eq("cantiere_id", cantiereId);
    if (err) setError(err.message);
    await load();
    setBusy(null);
  }

  return (
    <section className="psc-card">
      <div className="psc-head">
        <div>
          <span className="psc-eyebrow">Piano di sicurezza e coordinamento</span>
          <h2 className="psc-title">PSC del cantiere</h2>
          <p className="psc-sub">
            Usato da tutte le verifiche POS di questo cantiere per controllare misure integrative e
            procedure richieste dal PSC.
          </p>
        </div>
        <div className="psc-actions">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            hidden
            onChange={e => void onFile(e.target.files?.[0])}
          />
          <button type="button" className="psc-btn" disabled={!!busy} onClick={() => inputRef.current?.click()}>
            {psc ? "Sostituisci PSC" : "Carica PSC"}
          </button>
          {psc ? (
            <button type="button" className="psc-btn psc-btn-ghost" disabled={!!busy} onClick={() => void onRemove()}>
              Rimuovi
            </button>
          ) : null}
        </div>
      </div>
      <div className="psc-body">
        {loading ? (
          <span className="psc-muted">Caricamento…</span>
        ) : psc ? (
          <span>
            <strong>{psc.file_name}</strong> · {psc.page_count} pagine · caricato il{" "}
            {new Date(psc.uploaded_at).toLocaleDateString("it-IT")}
          </span>
        ) : (
          <span className="psc-muted">Nessun PSC caricato: le verifiche POS non potranno confrontare il POS con il PSC.</span>
        )}
        {busy ? <span className="psc-busy">{busy}</span> : null}
        {error ? <span className="psc-error">{error}</span> : null}
      </div>
      <style jsx>{`
        .psc-card {
          margin: 18px 0;
          padding: 18px 20px;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          background: #ffffff;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
        }
        .psc-head {
          display: flex;
          gap: 16px;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
        }
        .psc-eyebrow {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #2563eb;
        }
        .psc-title {
          margin: 4px 0 0;
          font-size: 18px;
          font-weight: 800;
          color: #0f172a;
        }
        .psc-sub {
          margin: 4px 0 0;
          font-size: 13px;
          color: #64748b;
          max-width: 620px;
        }
        .psc-actions {
          display: flex;
          gap: 8px;
        }
        .psc-btn {
          height: 38px;
          padding: 0 14px;
          border-radius: 12px;
          border: 0;
          background: #2563eb;
          color: #fff;
          font-weight: 800;
          font-size: 13px;
          cursor: pointer;
        }
        .psc-btn:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        .psc-btn-ghost {
          background: #f1f5f9;
          color: #334155;
        }
        .psc-body {
          margin-top: 12px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-size: 13px;
          color: #0f172a;
        }
        .psc-muted {
          color: #64748b;
        }
        .psc-busy {
          color: #2563eb;
          font-weight: 700;
        }
        .psc-error {
          color: #b91c1c;
          font-weight: 700;
        }
      `}</style>
    </section>
  );
}
