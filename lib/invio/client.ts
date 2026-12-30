import { supabase } from "@/lib/supabaseClient";

/* Invio dei verbali dal browser: prima si carica il PDF nell'archivio privato, poi il server lo spedisce. */
const ARCHIVIO = "verbali-inviati";
export type TipoVerbale = "cse" | "dl";
export type InvioFatto = { id: string; a: string[]; cc: string[]; copia: boolean; stato: "in_corso" | "inviata" | "errore"; esito: string | null; file: string; nome: string; quando: string };
export type StatoInvio = { attivo: boolean; da: string; rispostaA: string; chi: string; firma: string; rubrica: string[]; invii: InvioFatto[] };
export type Messaggio = { chiave: string; a: string[]; cc: string[]; copia: boolean; oggetto: string; testo: string; nome: string; blob: Blob };
export type EsitoInvio = { invio: Record<string, string> | null; versione?: number };
/** `definitivo`: non è partito nulla, la prossima prova è un invio nuovo. */
export class ErroreInvio extends Error {
  constructor(m: string, public definitivo: boolean) {
    super(m);
  }
}

async function sessione() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}
export async function statoInvio(id: string, cantiere: string): Promise<StatoInvio> {
  const s = await sessione();
  const r = await fetch(`/api/verbali/invia?${new URLSearchParams({ id, cantiere })}`, { headers: { Authorization: `Bearer ${s?.access_token ?? ""}` }, cache: "no-store" });
  if (!r.ok) throw new Error("Stato degli invii non disponibile.");
  return r.json();
}
export async function spedisci(tipo: TipoVerbale, id: string, cantiere: string, m: Messaggio, passo: (t: string) => void): Promise<EsitoInvio> {
  const s = await sessione();
  if (!s) throw new ErroreInvio("Sessione scaduta: accedi di nuovo.", true);
  if (m.blob.size > 25 * 1024 * 1024) throw new ErroreInvio("Il PDF supera 25 MB: scaricalo e mandalo con un altro mezzo.", true);
  passo("Carico il PDF…");
  const { error } = await supabase.storage
    .from(ARCHIVIO)
    .upload(`${s.user.id}/${cantiere}/${id}/${m.chiave}.pdf`, m.blob, { contentType: "application/pdf", upsert: false });
  // già caricato da una prova precedente con la stessa chiave: va bene quello
  if (error && !/exist|duplicate/i.test(error.message)) throw new ErroreInvio("Non riesco a caricare il PDF: controlla la rete e riprova.", false);
  passo("Invio…");
  let r: Response;
  try {
    r = await fetch("/api/verbali/invia", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.access_token}` },
      body: JSON.stringify({ tipo, id, chiave: m.chiave, a: m.a, cc: m.cc, copia: m.copia, oggetto: m.oggetto, testo: m.testo, nome: m.nome }),
    });
  } catch {
    throw new ErroreInvio("Connessione caduta durante l'invio. Premi di nuovo Invia: non partirà due volte.", false);
  }
  const x = (await r.json().catch(() => ({}))) as EsitoInvio & { ok?: boolean; error?: string; definitivo?: boolean };
  if (!r.ok || !x.ok) throw new ErroreInvio(x.error ?? "Risposta non arrivata. Premi di nuovo Invia: non partirà due volte.", x.definitivo ?? false);
  return x;
}
export async function copiaInviata(file: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(ARCHIVIO).download(file);
  if (error || !data) throw new Error("Copia non disponibile: riprova.");
  return data;
}
/** Toglie le copie rimaste di un cantiere già eliminato. */
export async function eliminaCopieInviate(userId: string, cantiereId: string | number) {
  const base = `${userId}/${cantiereId}`;
  const { data } = await supabase.storage.from(ARCHIVIO).list(base, { limit: 1000 });
  for (const c of data ?? []) {
    const { data: f } = await supabase.storage.from(ARCHIVIO).list(`${base}/${c.name}`, { limit: 1000 });
    if (f?.length) await supabase.storage.from(ARCHIVIO).remove(f.map(x => `${base}/${c.name}/${x.name}`));
  }
}
