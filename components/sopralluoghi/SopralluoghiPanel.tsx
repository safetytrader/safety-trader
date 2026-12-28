"use client";

import { useEffect, useState } from "react";
import { contaSopralluoghi } from "@/lib/sopralluoghi/archivio";

type Dati = Awaited<ReturnType<typeof contaSopralluoghi>>;
const giorno = (d: string) => d.split("-").reverse().join("/");

/** Riquadro nella pagina del cantiere: quanti verbali ci sono e che cosa resta aperto. */
export function SopralluoghiPanel({ cantiereId, onApri }: { cantiereId: string | number; onApri: () => void }) {
  const [dati, setDati] = useState<Dati | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    contaSopralluoghi(cantiereId)
      .then(d => vivo && setDati(d))
      .catch(e => vivo && setErrore(e instanceof Error ? e.message : "Sopralluoghi non disponibili."));
    return () => {
      vivo = false;
    };
  }, [cantiereId]);

  const ultimo = dati?.verbali[0];
  return (
    <section className="sop-card">
      <div className="sop-head">
        <div>
          <span className="sop-eyebrow">Coordinamento in cantiere</span>
          <h2 className="sop-title">Sopralluoghi</h2>
          <p className="sop-sub">
            Verbali di coordinamento e sopralluogo con domande per lavorazione, foto, interferenze e firme.
          </p>
        </div>
        <button type="button" className="sop-btn" onClick={onApri}>
          {!ultimo ? "Primo sopralluogo" : ultimo.stato === "bozza" ? `Continua il N° ${ultimo.numero}` : "Apri i sopralluoghi"}
        </button>
      </div>
      <p className="sop-body">
        {errore ? (
          <span className="sop-error">{errore}</span>
        ) : !dati ? (
          "Caricamento…"
        ) : !ultimo ? (
          "Nessun verbale."
        ) : (
          <>
            <strong>
              {dati.verbali.length} {dati.verbali.length === 1 ? "verbale" : "verbali"}
            </strong>
            , ultimo il {giorno(ultimo.data)}
            {ultimo.stato === "bozza" ? " (in bozza)" : ""}. {dati.punti}{" "}
            {dati.punti === 1 ? "punto aperto" : "punti aperti"}.
          </>
        )}
      </p>
      <style jsx>{`
        .sop-card {
          margin: 18px 0;
          padding: 18px 20px;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          background: #ffffff;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
        }
        .sop-head {
          display: flex;
          gap: 16px;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
        }
        .sop-eyebrow {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #2563eb;
        }
        .sop-title {
          margin: 4px 0 0;
          font-size: 18px;
          font-weight: 800;
          color: #0f172a;
        }
        .sop-sub {
          margin: 4px 0 0;
          font-size: 13px;
          color: #64748b;
          max-width: 620px;
        }
        .sop-btn {
          min-height: 44px;
          padding: 0 16px;
          border-radius: 12px;
          border: 0;
          background: #2563eb;
          color: #fff;
          font-weight: 800;
          font-size: 14px;
          cursor: pointer;
        }
        .sop-body {
          margin: 12px 0 0;
          font-size: 13px;
          color: #0f172a;
        }
        .sop-error {
          color: #b91c1c;
          font-weight: 700;
        }
      `}</style>
    </section>
  );
}
