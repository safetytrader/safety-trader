/**
 * Verbale di verifica del POS: costruito dall'ultima verifica salvata (pos_verifiche).
 * Struttura: dati generali, esito, rilievi numerati (bloccanti, da integrare, osservazioni),
 * osservazioni generali, prescrizioni, firme; in allegato la checklist completa.
 */
import { supabase } from "@/lib/supabaseClient";
import { leggiIntestazione, type Intestazione } from "@/lib/intestazione";
import { CHECKLIST_ITEMS } from "@/lib/constants";
import {
  POS_EXCLUDED_IDS,
  computeEsito,
  esitoLabel,
  type Ruolo,
  type VoceVerifica,
} from "@/lib/posVerification";
import type { RisultatoIncroci } from "@/lib/crossCheck";

type Cantiere = { nome?: string; indirizzo?: string; cse?: string; ruolo?: string } | null;
type Impresa = { id?: string; nome?: string; attivita?: string; checks?: Record<string, string> };
type UserLike = { email?: string | null; user_metadata?: Record<string, unknown> } | null;

export type VerificaSalvata = {
  id: string;
  ruolo: Ruolo;
  stato: "bozza" | "confermata";
  pos_file_name: string | null;
  pos_page_count: number | null;
  psc_file_name: string | null;
  items: Record<string, VoceVerifica>;
  sintesi: string | null;
  team: { osservazioni_generali?: string[]; incroci?: RisultatoIncroci | null } | null;
  warnings: string[] | null;
  created_at: string;
  confermata_at: string | null;
};

const GRAVITA_ORDINE = { bloccante: 0, da_integrare: 1, osservazione: 2 } as const;
const GRAVITA_LABEL: Record<string, string> = {
  bloccante: "Bloccante",
  da_integrare: "Da integrare",
  osservazione: "Osservazione",
};
const ESITO_VOCE_LABEL: Record<string, string> = {
  idoneo: "Presente e idoneo",
  non_idoneo: "Presente, non idoneo",
  assente: "Assente",
  non_applicabile: "Non applicabile",
};

function esc(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dataIt(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Ultima verifica dell'impresa: prima la più recente confermata, altrimenti la più recente in bozza. */
export async function loadUltimaVerificaPos(impresaId: string): Promise<VerificaSalvata | null> {
  const { data, error } = await supabase
    .from("pos_verifiche")
    .select("id, ruolo, stato, pos_file_name, pos_page_count, psc_file_name, items, sintesi, team, warnings, created_at, confermata_at")
    .eq("impresa_id", impresaId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const rows = (data || []) as VerificaSalvata[];
  return rows.find(r => r.stato === "confermata") || rows[0] || null;
}

export function vociVerifica(v: VerificaSalvata): VoceVerifica[] {
  return CHECKLIST_ITEMS.filter(i => !POS_EXCLUDED_IDS.includes(i.id))
    .map(i => v.items?.[i.id])
    .filter(Boolean) as VoceVerifica[];
}

/** Rilievi della verifica incrociata (figure, nomine, formazione, idoneità, rapporto di lavoro). */
export function incrociVerifica(v: VerificaSalvata): VoceVerifica[] {
  return (v.team?.incroci?.rilievi || []) as VoceVerifica[];
}

/** Voci della checklist più i rilievi della verifica incrociata. */
export function tutteLeVoci(v: VerificaSalvata): VoceVerifica[] {
  return [...vociVerifica(v), ...incrociVerifica(v)];
}

/** Tabella della verifica incrociata delle figure, per verbale e report. */
export function incrociTableHtml(v: VerificaSalvata) {
  const righe = v.team?.incroci?.righe || [];
  if (!righe.length) return "";
  const esitoTxt = { coerente: "Coerente", incongruente: "Incongruente", incompleto: "Incompleto" } as const;
  return `<table class="vp-tbl">
    <thead><tr><th>Figura</th><th>POS</th><th>DVR</th><th>Nomina / visura</th><th>Formazione / idoneità</th><th class="c-g">Esito</th></tr></thead>
    <tbody>${righe
      .map(
        r => `<tr><td><strong>${esc(r.label)}</strong></td><td>${esc(r.pos)}</td><td>${esc(r.dvr)}</td><td>${esc(r.nomina)}</td><td>${esc(r.formazione)}</td><td class="c-g">${esc(esitoTxt[r.esito] || r.esito)}</td></tr>`
      )
      .join("")}</tbody>
  </table>`;
}

/** Rilievi numerati: prima i bloccanti, poi da integrare, poi osservazioni; in ordine di checklist. */
export function rilieviNumerati(voci: VoceVerifica[]) {
  return voci
    .filter(v => v.esito === "non_idoneo" || v.esito === "assente")
    .map((v, idx) => ({ v, idx }))
    .sort(
      (a, b) =>
        (GRAVITA_ORDINE[(a.v.gravita || "da_integrare") as keyof typeof GRAVITA_ORDINE] ?? 1) -
          (GRAVITA_ORDINE[(b.v.gravita || "da_integrare") as keyof typeof GRAVITA_ORDINE] ?? 1) || a.idx - b.idx
    )
    .map(({ v }, i) => ({ n: i + 1, v }));
}

function pagineEvidenza(v: VoceVerifica) {
  const p = [...new Set((v.evidenze || []).filter(e => e.pagina && e.riscontrata !== false).map(e => e.pagina))];
  return p.length ? `p. ${p.join(", ")}` : "—";
}

/** Tabella dei rilievi riutilizzabile anche nel report PDF. */
export function rilieviTableHtml(voci: VoceVerifica[]) {
  const ril = rilieviNumerati(voci);
  if (!ril.length) return `<p class="vp-meta">Nessun rilievo: tutte le voci verificate risultano idonee o non applicabili.</p>`;
  const label = Object.fromEntries(CHECKLIST_ITEMS.map(i => [i.id, i.label]));
  return `<table class="vp-tbl">
    <thead><tr><th class="c-n">N.</th><th class="c-g">Gravità</th><th>Rilievo</th><th>Integrazione richiesta all'impresa</th><th class="c-r">Riferimento</th></tr></thead>
    <tbody>${ril
      .map(
        ({ n, v }) => `<tr class="g-${esc(v.gravita || "da_integrare")}">
        <td class="c-n">${n}</td>
        <td class="c-g"><span class="vp-pill vp-${esc(v.gravita || "da_integrare")}">${esc(GRAVITA_LABEL[v.gravita || "da_integrare"])}</span></td>
        <td><strong>${esc(v.id.toUpperCase())} — ${esc((v as VoceVerifica & { label?: string }).label || label[v.id])}</strong><br/>${esc(v.rilievo || v.motivazione || "")}${
          pagineEvidenza(v) !== "—" ? `<br/><span class="vp-meta">POS ${esc(pagineEvidenza(v))}</span>` : ""
        }</td>
        <td>${esc(v.integrazione || "—")}</td>
        <td class="c-r">${esc(v.riferimento || "")}</td>
      </tr>`
      )
      .join("")}</tbody>
  </table>`;
}

export const VERBALE_CSS = `
  .vp-tbl { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin: 6px 0 12px; }
  .vp-tbl th, .vp-tbl td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: top; text-align: left; }
  .vp-tbl th { background: #f1f5f9; font-weight: 700; }
  .vp-tbl .c-n { width: 26px; text-align: center; }
  .vp-tbl .c-g { width: 78px; }
  .vp-tbl .c-r { width: 110px; font-size: 8.5pt; color: #475569; }
  .vp-pill { display: inline-block; padding: 1px 6px; border-radius: 8px; font-size: 8pt; font-weight: 700; }
  .vp-bloccante { background: #fee2e2; color: #991b1b; }
  .vp-da_integrare { background: #fef3c7; color: #92400e; }
  .vp-osservazione { background: #e0f2fe; color: #075985; }
  .vp-meta { font-size: 8.5pt; color: #64748b; }
`;

function prescrizioni(esito: string, ruolo: Ruolo, ril: ReturnType<typeof rilieviNumerati>) {
  const bloccanti = ril.filter(r => r.v.gravita === "bloccante").map(r => r.n);
  const integrare = ril.filter(r => r.v.gravita !== "bloccante" && r.v.gravita !== "osservazione").map(r => r.n);
  const num = (a: number[]) => (a.length === 1 ? `n. ${a[0]}` : `nn. ${a.join(", ")}`);
  if (esito === "non_idoneo") {
    return ruolo === "affidataria"
      ? `Il POS non è congruo. L'impresa esecutrice deve revisionarlo secondo i rilievi ${num([...bloccanti, ...integrare])} e ritrasmetterlo all'impresa affidataria per una nuova verifica; il POS non viene trasmesso al CSE nella versione esaminata.`
      : `Il POS non è idoneo. L'impresa esecutrice deve revisionarlo secondo i rilievi ${num([...bloccanti, ...integrare])} e ritrasmetterlo per una nuova verifica prima dell'inizio delle lavorazioni a cui i rilievi si riferiscono.`;
  }
  if (esito === "idoneo_con_prescrizioni") {
    return `L'impresa esecutrice deve integrare il POS secondo i rilievi ${num(integrare)} e trasmettere la revisione${
      ruolo === "affidataria" ? " all'impresa affidataria" : " al CSE"
    } prima dell'inizio delle lavorazioni a cui le integrazioni si riferiscono.`;
  }
  return ruolo === "affidataria"
    ? "Nessuna prescrizione: il POS può essere trasmesso al CSE."
    : "Nessuna prescrizione.";
}

export function buildVerbalePosHtml(cantiere: Cantiere, imp: Impresa, user: UserLike, ver: VerificaSalvata, testa: Intestazione = {}) {
  const voci = vociVerifica(ver);
  const tutte = tutteLeVoci(ver);
  const esito = computeEsito(tutte);
  const ril = rilieviNumerati(tutte);
  const rilByVoce = Object.fromEntries(ril.map(r => [r.v.id, r.n]));
  const md = (user?.user_metadata || {}) as Record<string, unknown>;
  const verificatore = [md.nome, md.cognome].map(x => String(x ?? "").trim()).filter(Boolean).join(" ");
  const societa = String(md.societa ?? "").trim();
  const isCse = ver.ruolo !== "affidataria";
  const titolo = isCse
    ? "VERBALE DI VERIFICA DI IDONEITÀ DEL PIANO OPERATIVO DI SICUREZZA"
    : "VERBALE DI VERIFICA DI CONGRUENZA DEL PIANO OPERATIVO DI SICUREZZA";
  const base = isCse
    ? "ai sensi dell'art. 92, comma 1, lett. b) del D.Lgs. 81/2008 e s.m.i."
    : "ai sensi degli artt. 97, comma 3, lett. b) e 101, comma 3, del D.Lgs. 81/2008 e s.m.i.";
  const osservazioni = (ver.team?.osservazioni_generali || []).filter(Boolean);
  const label = Object.fromEntries(CHECKLIST_ITEMS.map(i => [i.id, i]));
  const checks = imp.checks || {};
  const esclusiRows = POS_EXCLUDED_IDS.map(id => {
    const it = label[id];
    const val = checks[id];
    const stato = val === "si" ? "Conforme" : val === "no" ? "Non conforme" : val === "n.a." || val === "na" ? "N.A." : "Da verificare";
    return `<tr><td class="c-n">${esc(id.toUpperCase())}</td><td>${esc(it?.label)}</td><td class="c-r">All. XV, punto 3.2.1, lett. ${esc(it?.lettera)})</td><td colspan="3">${esc(stato)} — verificata su documenti separati dal POS (${id === "g2" ? "PiMUS" : "attestati di formazione"})</td></tr>`;
  }).join("");

  const dataVerifica = dataIt(ver.confermata_at || ver.created_at);
  const bozza = ver.stato !== "confermata";

  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"/>
<title>Verbale verifica POS — ${esc(imp.nome)}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 10pt; color: #0f172a; line-height: 1.4; }
  h1 { font-size: 13.5pt; text-align: center; margin: 0; letter-spacing: 0.02em; }
  .base { text-align: center; font-size: 9.5pt; color: #334155; margin: 4px 0 14px; }
  h2 { font-size: 11pt; margin: 16px 0 6px; padding-bottom: 3px; border-bottom: 2px solid #0f172a; }
  .kv { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  .kv th { width: 34%; text-align: left; background: #f8fafc; }
  .kv th, .kv td { border: 1px solid #cbd5e1; padding: 5px 7px; vertical-align: top; }
  .esito { border: 2px solid #0f172a; padding: 10px 12px; margin: 6px 0; }
  .esito strong { font-size: 12.5pt; display: block; margin-bottom: 4px; }
  .esito.non_idoneo { border-color: #b91c1c; } .esito.idoneo_con_prescrizioni { border-color: #b45309; } .esito.idoneo { border-color: #15803d; }
  .testa { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin: 0 0 14px; padding-bottom: 10px; border-bottom: 3px solid #0f172a; }
  .testa img { max-width: 44mm; max-height: 18mm; } .testa img + div { text-align: right; }
  .testa strong { display: block; font-size: 12pt; } .testa span { display: block; font-size: 8.5pt; color: #475569; }
  .bozza { margin: 0 0 10px; padding: 6px 10px; background: #fef3c7; color: #92400e; font-weight: 700; text-align: center; }
  .firme { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 18px; font-size: 9.5pt; }
  .firme div { border-top: 1px solid #0f172a; padding-top: 4px; min-height: 60px; }
  .page-break { page-break-before: always; break-before: page; }
  ul { margin: 4px 0; padding-left: 18px; }
  ${VERBALE_CSS}
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .vp-tbl thead { display: table-header-group; } }
</style></head>
<body>
  ${bozza ? `<div class="bozza">BOZZA — verifica non ancora confermata</div>` : ""}
  ${testa.logo || testa.n ? `<div class="testa">${testa.logo ? `<img src="${esc(testa.logo)}" alt="Logo"/>` : ""}<div><strong>${esc(testa.n)}</strong>${(testa.l || []).map(r => `<span>${esc(r)}</span>`).join("")}</div></div>` : ""}
  <h1>${titolo}</h1>
  <p class="base">${base}</p>

  <h2>1. Dati generali</h2>
  <table class="kv"><tbody>
    <tr><th>Cantiere</th><td>${esc(cantiere?.nome || "—")}${cantiere?.indirizzo ? ` — ${esc(cantiere.indirizzo)}` : ""}</td></tr>
    <tr><th>Impresa esecutrice</th><td>${esc(imp.nome || "—")}</td></tr>
    <tr><th>Lavorazioni affidate</th><td>${esc(imp.attivita || "—")}</td></tr>
    <tr><th>Documenti esaminati</th><td>POS: ${esc(ver.pos_file_name || "—")}${ver.pos_page_count ? ` (${ver.pos_page_count} pagine)` : ""}<br/>PSC del cantiere: ${esc(ver.psc_file_name || "non disponibile — confronto con il PSC non eseguito")}</td></tr>
    <tr><th>Data della verifica</th><td>${esc(dataVerifica)}</td></tr>
    <tr><th>Verificatore</th><td>${esc(verificatore || "")}${societa ? ` — ${esc(societa)}` : ""}${isCse ? " (Coordinatore per l'esecuzione)" : " (impresa affidataria)"}</td></tr>
  </tbody></table>

  <h2>2. Esito</h2>
  <div class="esito ${esc(esito)}">
    <strong>${esc(esitoLabel(esito, ver.ruolo))}</strong>
    ${esc(ver.sintesi || "")}
  </div>

  <h2>3. Rilievi</h2>
  ${rilieviTableHtml(tutte)}
  ${incrociTableHtml(ver) ? `<p class="vp-meta" style="margin-top:8px"><strong>Verifica incrociata delle figure</strong> — nominativi e formazione di datore di lavoro, RSPP, medico competente e RLS confrontati tra POS, DVR, visura, nomine, attestati e idoneità sanitarie (rilievi X).</p>${incrociTableHtml(ver)}` : ""}

  ${osservazioni.length ? `<h2>4. Osservazioni generali sul documento</h2><ul>${osservazioni.map(o => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}

  <h2>${osservazioni.length ? "5" : "4"}. Prescrizioni</h2>
  <p>${esc(prescrizioni(esito, ver.ruolo, ril))}</p>

  <h2>${osservazioni.length ? "6" : "5"}. Firme</h2>
  <div class="firme">
    <div>${isCse ? "Il Coordinatore per la sicurezza in fase di esecuzione" : "Per l'impresa affidataria (datore di lavoro o delegato)"}</div>
    <div>Per presa visione — l'impresa esecutrice</div>
  </div>

  <div class="page-break"></div>
  <h2>Allegato A — Checklist di verifica (Allegato XV, punto 3.2.1)</h2>
  <table class="vp-tbl">
    <thead><tr><th class="c-n">Voce</th><th>Contenuto</th><th class="c-r">Riferimento</th><th class="c-g">Esito</th><th class="c-g">Evidenza nel POS</th><th class="c-n">Ril. n.</th></tr></thead>
    <tbody>
      ${voci
        .map(
          v => `<tr>
        <td class="c-n">${esc(v.id.toUpperCase())}</td>
        <td>${esc(label[v.id]?.label)}${v.motivazione ? `<br/><span class="vp-meta">${esc(v.motivazione)}</span>` : ""}</td>
        <td class="c-r">${esc(v.riferimento)}</td>
        <td class="c-g">${esc(ESITO_VOCE_LABEL[v.esito] || v.esito)}</td>
        <td class="c-g">${esc(pagineEvidenza(v))}</td>
        <td class="c-n">${rilByVoce[v.id] ?? "—"}</td>
      </tr>`
        )
        .join("")}
      ${esclusiRows}
    </tbody>
  </table>
  <p class="vp-meta">Verifica eseguita con il supporto di Safety Trader. Gli esiti sono stati ${bozza ? "proposti dal sistema e sono in attesa di conferma" : "riesaminati e confermati"} dal verificatore, che ne resta responsabile.</p>
  <script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 500); });</script>
</body></html>`;
}

export async function openVerbalePosPrint(cantiere: Cantiere, imp: Impresa, user: UserLike) {
  if (!imp.id) throw new Error("Impresa non valida.");
  // la finestra va aperta subito (prima delle chiamate asincrone) per non essere bloccata come popup
  const win = window.open("", "_blank", "width=820,height=1160");
  if (!win) throw new Error("Impossibile aprire la finestra di stampa. Consenti i popup per questo sito.");
  win.document.write("<p style='font-family:sans-serif;padding:20px'>Preparazione del verbale…</p>");
  const ver = await loadUltimaVerificaPos(imp.id);
  if (!ver) {
    win.close();
    throw new Error("Nessuna verifica del POS per questa impresa: avviala dalla scheda Checklist.");
  }
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user?.id;
  const testa = id ? await leggiIntestazione(id).catch(() => ({})) : {};
  const html = buildVerbalePosHtml(cantiere, imp, user, ver, testa);
  win.document.open();
  win.document.write(html);
  win.document.close();
}
