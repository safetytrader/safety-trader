"use client";

import { useEffect, useState } from "react";
import type { CantiereApp } from "@/lib/sopralluoghi/archivio";
import { creaVerbaleDl, elencoVerbaliDl, type RigaElencoDl } from "@/lib/verbaliDl/archivio";

const giorno = (d: string) => d.split("-").reverse().join("/");
const conta = (n: number, uno: string, piu: string) => `${n} ${n === 1 ? uno : piu}`;
const STATI: Record<RigaElencoDl["stato"], string> = {
  bozza: "Bozza",
  riaperto: "Da rifirmare",
  firme: "Firme da completare",
  inviare: "Da inviare all'impresa",
  aperti: "Firmato, con punti aperti",
  chiuso: "Chiuso",
};
const PRIMI = 10;

type Props = { cantiere: CantiereApp; onApri: (verbaleId: string) => void };

/** Elenco dei verbali della direzione lavori nella pagina del cantiere. */
export function VerbaliDlPanel({ cantiere, onApri }: Props) {
  const [righe, setRighe] = useState<RigaElencoDl[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [tutti, setTutti] = useState(false);
  const [creo, setCreo] = useState(false);
  const [numero, setNumero] = useState("1");
  const cantiereId = cantiere.id;

  useEffect(() => {
    let vivo = true;
    elencoVerbaliDl(cantiereId)
      .then(r => vivo && setRighe(r))
      .catch(e => vivo && setErrore(e instanceof Error ? e.message : "Verbali non disponibili."));
    return () => {
      vivo = false;
    };
  }, [cantiereId]);

  const ultimo = righe?.[0];
  const inCorso = ultimo && (ultimo.stato === "bozza" || ultimo.stato === "riaperto") ? ultimo : null;
  const aperti = righe?.reduce((n, r) => n + r.aperti, 0) ?? 0;

  async function principale() {
    if (inCorso) return onApri(inCorso.id);
    const n = Number(numero);
    if (!ultimo && (!Number.isInteger(n) || n < 1)) return setErrore("Scrivi un numero intero, da 1 in su.");
    setCreo(true);
    setErrore(null);
    try {
      onApri(await creaVerbaleDl(cantiere, ultimo ? undefined : n));
    } catch (e) {
      setErrore(e instanceof Error ? e.message : "Verbale non creato.");
      setCreo(false);
    }
  }

  return (
    <section className="sop-card">
      <div className="sop-head">
        <div>
          <span className="sop-eyebrow">Direzione lavori</span>
          <h2 className="sop-title">Verbali del direttore dei lavori</h2>
          {righe?.length ? (
            <p className="sop-sub">
              {conta(righe.length, "verbale", "verbali")}, {conta(aperti, "punto aperto", "punti aperti")}
            </p>
          ) : null}
        </div>
        <button type="button" className="sop-btn" disabled={creo || !righe} onClick={() => void principale()}>
          {creo ? "Creo…" : inCorso ? `Continua il N° ${inCorso.numero}` : ultimo || !righe ? "Nuovo verbale DL" : "Primo verbale DL"}
        </button>
      </div>
      {errore ? (
        <p className="sop-error" role="alert">
          {errore}
        </p>
      ) : null}
      {!righe && !errore ? <p className="sop-vuoto">Caricamento…</p> : null}
      {righe && !righe.length ? (
        <div className="sop-vuoto">
          <p>Nessun verbale. È separato da quello del CSE e ha una numerazione sua: vale per committente pubblico e privato.</p>
          <label className="sop-primo">
            Numero del primo verbale
            <input inputMode="numeric" value={numero} onChange={e => setNumero(e.target.value)} />
          </label>
        </div>
      ) : null}
      {righe?.length ? (
        <table className="sop-tab">
          <thead>
            <tr>
              <th scope="col">Verbale</th>
              <th scope="col">Lavorazioni</th>
              <th scope="col">Rilievi</th>
              <th scope="col">Stato</th>
              <th scope="col">
                <span className="sop-nascosto">Azioni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(tutti ? righe : righe.slice(0, PRIMI)).map(r => {
              const bozza = r.stato === "bozza" || r.stato === "riaperto";
              return (
                <tr key={r.id}>
                  <td className="sop-num">
                    <b>N° {r.numero}</b>
                    <span className="sop-nota">{giorno(r.data)}</span>
                  </td>
                  <td data-l="Lavorazioni">
                    <div>{r.lavorazioni.length ? r.lavorazioni.join(", ") : <span className="sop-nota">Nessuna indicata</span>}</div>
                  </td>
                  <td data-l="Rilievi">
                    <div>
                      {bozza ? <span className="sop-nota">In compilazione</span> : r.rilievi || "Nessuno"}
                      {r.aperti ? <span className="sop-nota">{conta(r.aperti, "punto aperto", "punti aperti")}</span> : null}
                    </div>
                  </td>
                  <td data-l="Stato">
                    <div>
                      <span className={`sop-stato sop-${r.stato}`}>{STATI[r.stato]}</span>
                      {r.mancano.length ? <span className="sop-nota sop-arancio">Manca: {r.mancano.join(", ")}</span> : null}
                      {r.inviato ? <span className="sop-nota sop-inviato">Inviato</span> : null}
                    </div>
                  </td>
                  <td className="sop-az">
                    <button
                      type="button"
                      className="sop-apri"
                      onClick={() => onApri(r.id)}
                      aria-label={`${bozza ? "Continua" : "Apri"} il verbale DL N° ${r.numero}`}
                    >
                      {bozza ? "Continua" : "Apri"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}
      {righe && righe.length > PRIMI ? (
        <button type="button" className="sop-apri sop-tutti" onClick={() => setTutti(t => !t)}>
          {tutti ? "Mostra solo gli ultimi" : `Mostra tutti i ${righe.length} verbali`}
        </button>
      ) : null}
      <style jsx>{`
        .sop-card {
          margin: 18px 0;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          background: #ffffff;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
          overflow: hidden;
          color: #0f172a;
        }
        .sop-head {
          display: flex;
          gap: 16px;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          padding: 18px 20px;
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
        }
        .sop-sub {
          margin: 4px 0 0;
          font-size: 14px;
          color: #475569;
        }
        .sop-btn {
          min-height: 44px;
          padding: 0 18px;
          border-radius: 12px;
          border: 0;
          background: #2563eb;
          color: #fff;
          font-weight: 800;
          font-size: 14px;
          cursor: pointer;
        }
        .sop-btn:disabled {
          opacity: 0.6;
          cursor: default;
        }
        .sop-vuoto,
        .sop-error {
          margin: 0;
          padding: 0 20px 18px;
          font-size: 14px;
          color: #475569;
        }
        .sop-vuoto p {
          margin: 0;
        }
        .sop-primo {
          display: block;
          margin-top: 12px;
          font-weight: 700;
          color: #0f172a;
        }
        .sop-primo input {
          display: block;
          width: 110px;
          min-height: 44px;
          margin-top: 4px;
          padding: 8px 12px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 16px;
        }
        .sop-error {
          color: #b91c1c;
          font-weight: 700;
        }
        .sop-tab {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
          line-height: 1.4;
        }
        .sop-tab th {
          padding: 10px 12px;
          text-align: left;
          font-size: 12px;
          font-weight: 700;
          color: #475569;
          background: #f8fafc;
          border-block: 1px solid #e2e8f0;
          white-space: nowrap;
        }
        .sop-tab td {
          padding: 14px 12px;
          vertical-align: top;
          border-top: 1px solid #e2e8f0;
          overflow-wrap: break-word;
        }
        .sop-tab th:first-child,
        .sop-tab td:first-child {
          padding-left: 20px;
        }
        .sop-tab th:last-child,
        .sop-tab td:last-child {
          padding-right: 20px;
        }
        .sop-tab tbody tr:first-child td {
          border-top: 0;
        }
        .sop-tab tbody tr:hover {
          background: #f8fafc;
        }
        .sop-num {
          white-space: nowrap;
        }
        .sop-num b {
          font-size: 16px;
        }
        .sop-nota {
          display: block;
          font-size: 13px;
          color: #64748b;
        }
        .sop-ora {
          display: block;
        }
        .sop-rosso {
          color: #b91c1c;
          font-weight: 700;
        }
        .sop-arancio {
          color: #b45309;
          font-weight: 600;
        }
        .sop-stato {
          display: inline-block;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          background: #f1f5f9;
          color: #334155;
        }
        .sop-riaperto,
        .sop-inviare,
        .sop-firme {
          background: #fef3c7;
          color: #92400e;
        }
        .sop-aperti {
          background: #dbeafe;
          color: #1d4ed8;
        }
        .sop-chiuso {
          background: #dcfce7;
          color: #166534;
        }
        .sop-inviato {
          margin: 4px 0 0 2px;
        }
        .sop-az {
          text-align: right;
        }
        .sop-apri {
          min-height: 40px;
          padding: 0 14px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          background: #fff;
          color: #1d4ed8;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
          white-space: nowrap;
        }
        .sop-apri:hover {
          border-color: #2563eb;
        }
        .sop-btn:focus-visible,
        .sop-apri:focus-visible {
          outline: 3px solid #93c5fd;
          outline-offset: 2px;
        }
        .sop-tutti {
          margin: 6px 20px 18px;
        }
        .sop-nascosto {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }
        @media (max-width: 860px) {
          .sop-tab thead {
            display: none;
          }
          .sop-tab,
          .sop-tab tbody {
            display: block;
          }
          .sop-tab tr {
            display: block;
            padding: 14px 16px;
            border-top: 1px solid #e2e8f0;
          }
          .sop-tab tbody tr:hover {
            background: none;
          }
          .sop-tab td,
          .sop-tab td:first-child,
          .sop-tab td:last-child {
            display: grid;
            grid-template-columns: 112px minmax(0, 1fr);
            gap: 10px;
            padding: 5px 0;
            border: 0;
          }
          .sop-tab td[data-l]::before {
            content: attr(data-l);
            font-size: 13px;
            color: #64748b;
          }
          .sop-tab td.sop-num,
          .sop-tab td.sop-az {
            display: block;
            text-align: left;
          }
          .sop-num .sop-nota,
          .sop-ora {
            display: inline;
            margin-left: 8px;
          }
          .sop-apri,
          .sop-btn {
            min-height: 44px;
          }
          .sop-az .sop-apri {
            width: 100%;
            margin-top: 4px;
          }
          .sop-tutti {
            margin: 0 16px 16px;
          }
        }
      `}</style>
    </section>
  );
}
