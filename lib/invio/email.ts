/* Aspetto e regole della mail che accompagna un verbale. Nessuna dipendenza: la usano server e finestra di invio. */
import type { Intestazione } from "@/lib/intestazione";

export const MAX_DESTINATARI = 10;
/** Un indirizzo pulito, oppure null se non è valido. */
export function indirizzo(x: unknown): string | null {
  const s = String(x ?? "").trim().toLowerCase();
  return s.length <= 254 && /^[^\s@<>"(),;:\\[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) ? s : null;
}
export const unaRiga = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const E = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export type DatiMail = {
  titolo: string;
  numero: number;
  data: string; // gg/mm/aaaa
  cantiere: string;
  testo: string;
  nomeFile: string;
  testa: Intestazione;
  conLogo: boolean;
  rispostaA: string;
};

export function mailHtml(m: DatiMail) {
  const f = "font-family:Segoe UI,Helvetica,Arial,sans-serif";
  const par = m.testo
    .trim()
    .split(/\n{2,}/)
    .map(p => `<p style="margin:0 0 16px;${f};font-size:16px;line-height:1.55;color:#101a2e">${E(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const riga = (l: string, x: string) =>
    `<tr><td style="padding:7px 14px 7px 0;${f};font-size:14px;color:#4c5a73;vertical-align:top;white-space:nowrap">${l}</td><td style="padding:7px 0;${f};font-size:14px;font-weight:600;color:#101a2e;word-break:break-word">${E(x)}</td></tr>`;
  const righe = (m.testa.l ?? []).map(r => `<div style="${f};font-size:12px;line-height:1.5;color:#4c5a73">${E(r)}</div>`).join("");
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${E(m.titolo)}</title></head>
<body style="margin:0;padding:0;background:#eef1f6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff">
<tr><td style="padding:22px 28px">${m.conLogo ? `<img src="cid:logo" alt="${E(m.testa.n || "Logo")}" height="52" style="display:block;height:52px;width:auto;max-width:200px;border:0;margin:0 0 12px">` : ""}${m.testa.n ? `<div style="${f};font-size:16px;font-weight:700;color:#10234a">${E(m.testa.n)}</div>` : ""}${righe}</td></tr>
<tr><td style="background:#10234a;border-bottom:4px solid #ff9f1c;padding:20px 28px"><div style="${f};font-size:20px;line-height:1.25;font-weight:700;color:#ffffff">${E(m.titolo)}</div><div style="${f};font-size:14px;color:#c4d3ef;padding-top:4px">N° ${m.numero} del ${E(m.data)}</div></td></tr>
<tr><td style="padding:26px 28px 10px">${par}</td></tr>
<tr><td style="padding:0 28px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #cfd8e6;border-bottom:1px solid #cfd8e6">${riga("Cantiere", m.cantiere)}${riga("Verbale", `N° ${m.numero} del ${m.data}`)}${riga("Allegato", m.nomeFile)}</table></td></tr>
<tr><td style="background:#f6f8fb;padding:16px 28px;${f};font-size:12px;line-height:1.5;color:#4c5a73">Per rispondere usa «Rispondi»: il messaggio arriva a ${E(m.rispostaA)}.<br>Inviato con SafetyTrader per conto di ${E(m.testa.chi || m.testa.n || m.rispostaA)}. Se hai ricevuto questa email per errore, avvisa il mittente ed eliminala.</td></tr>
</table></td></tr></table></body></html>`;
}
export const mailTesto = (m: DatiMail) =>
  `${m.testo.trim()}\n\n--\nCantiere: ${m.cantiere}\nVerbale: ${m.titolo} N° ${m.numero} del ${m.data}\nAllegato: ${m.nomeFile}\n\n${[m.testa.n, ...(m.testa.l ?? [])].filter(Boolean).join("\n")}\n\nPer rispondere scrivi a ${m.rispostaA}. Inviato con SafetyTrader.`;
