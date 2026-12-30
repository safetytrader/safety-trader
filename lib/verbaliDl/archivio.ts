import { supabase } from "@/lib/supabaseClient";
import { leggiIntestazione } from "@/lib/intestazione";
import { spedisci, statoInvio, type Messaggio } from "@/lib/invio/client";
import type { CantiereApp, Salvataggio } from "@/lib/sopralluoghi/archivio";

/* Verbali della direzione lavori: lettura e salvataggio su Supabase, con copia sul dispositivo finché la rete non conferma. */

const BUCKET = "verbali-dl";
export type Json = Record<string, unknown>;
export type Documento = Json & { ap?: unknown[]; sez: unknown[]; ril?: number; fir: { k: string; n: string; r: string; op?: boolean }[] };
export type VerbaleDl = {
  id: string;
  n: number;
  d: string;
  stato: "bozza" | "emesso";
  dati: Json;
  doc: Documento | null;
  fi: Record<string, Json>;
  inv: Json | null;
  riap: number;
};
type Riga = {
  id: string;
  numero: number;
  data: string;
  stato: "bozza" | "emesso";
  dati: Json;
  documento: Documento | null;
  firme: Record<string, Json>;
  invio: Json | null;
  versione: number;
  riaperture: number;
};
type Copia = { chiave: string; versione: number; dati: Json };

function spiega(m: string) {
  if (/fetch|network|load failed/i.test(m)) return "Serve la connessione a internet. Riprova quando torna la rete.";
  if (/verbali_dl_una_bozza_idx/.test(m)) return "C'è già un verbale DL in bozza per questo cantiere: ricarica la pagina.";
  if (/schema cache|does not exist|could not find/i.test(m)) return "Il verbale della direzione lavori non è ancora attivo nel database.";
  return m;
}
const errore = (e: unknown) => new Error(spiega(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)));

/** Testo con le chiavi in ordine: il database riordina i campi, il confronto non deve accorgersene. */
const testo = (x: unknown): string =>
  JSON.stringify(x, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v
  );
export const oggi = () => {
  const o = new Date();
  return `${o.getFullYear()}-${String(o.getMonth() + 1).padStart(2, "0")}-${String(o.getDate()).padStart(2, "0")}`;
};

// ---- copia sul dispositivo
let dbp: Promise<IDBDatabase> | null = null;
function locale() {
  return (dbp ??= new Promise<IDBDatabase>((ok, no) => {
    const q = indexedDB.open("safetytrader-verbali-dl", 1);
    q.onupgradeneeded = () => {
      q.result.createObjectStore("foto");
      q.result.createObjectStore("copie", { keyPath: "chiave" });
    };
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  }).catch(e => {
    dbp = null;
    throw e;
  }));
}
async function su<T>(archivio: "foto" | "copie", modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await locale();
  return new Promise<T>((ok, no) => {
    const t = d.transaction(archivio, modo);
    const q = f(t.objectStore(archivio));
    t.oncomplete = () => ok(q.result as T);
    t.onerror = t.onabort = () => no(t.error);
  });
}

const daRiga = (r: Riga): VerbaleDl => ({
  id: r.id,
  n: r.numero,
  d: r.data,
  stato: r.stato,
  dati: r.dati ?? {},
  doc: r.documento,
  fi: r.firme ?? {},
  inv: r.invio,
  riap: r.riaperture,
});
/** Solo i campi che in quello stato possono cambiare. */
const campi = (v: VerbaleDl): Json => (v.stato === "bozza" ? { data: v.d, dati: v.dati } : { firme: v.fi, invio: v.inv });
const conCopia = (r: Riga, c: Json): Riga => ({ ...r, ...c }) as Riga;

/** Firme che mancano: DL e chi compila. L'impresa firma per presa visione: se manca, basta registrare l'invio. */
export function firmeMancanti(v: Pick<VerbaleDl, "doc" | "fi">) {
  const f = v.doc?.fir ?? [];
  return { obbligatorie: f.filter(x => !x.op && !v.fi[x.k]), impresa: f.find(x => x.op && !v.fi[x.k]) };
}

export type RigaElencoDl = {
  id: string;
  numero: number;
  data: string;
  lavorazioni: string[];
  rilievi: number;
  aperti: number;
  mancano: string[];
  stato: "bozza" | "riaperto" | "firme" | "inviare" | "aperti" | "chiuso";
  inviato: boolean;
};

export async function elencoVerbaliDl(cantiereId: string | number): Promise<RigaElencoDl[]> {
  const { data, error } = await supabase
    .from("verbali_dl")
    .select("id, numero, data, stato, dati, ap:documento->ap, ril:documento->ril, fir:documento->fir, firme, invio, riaperture")
    .eq("cantiere_id", cantiereId)
    .order("numero", { ascending: false });
  if (error) throw errore(error);
  // del documento bastano questi campi: il resto, logo compreso, qui non serve
  const righe = ((data ?? []) as unknown as (Riga & Documento)[]).map(x => ({ ...x, documento: x.fir ? { ap: x.ap, ril: x.ril, fir: x.fir, sez: [] } : null })) as Riga[];
  const ultimoFirmato = righe.find(r => r.stato === "emesso")?.id;
  return righe.map(r => {
    const v = daRiga(r);
    const bozza = r.stato === "bozza";
    const m = firmeMancanti(v);
    // i punti aperti passano al verbale dopo: contano solo quelli dell'ultimo firmato
    const aperti = r.id === ultimoFirmato ? (v.doc?.ap?.length ?? 0) : 0;
    return {
      id: r.id,
      numero: r.numero,
      data: r.data,
      lavorazioni: ((r.dati?.lav ?? []) as { t?: string }[]).map(a => a.t ?? "").filter(Boolean),
      rilievi: v.doc?.ril ?? 0,
      aperti,
      mancano: bozza ? [] : m.obbligatorie.map(x => x.n || x.r),
      stato: bozza ? (r.riaperture ? "riaperto" : "bozza") : m.obbligatorie.length ? "firme" : m.impresa && !r.invio ? "inviare" : aperti ? "aperti" : "chiuso",
      inviato: !!r.invio,
    };
  });
}

// dal verbale di prima restano i dati fissi del cantiere, i presenti e le attività dell'avanzamento
const FISSI = ["reg", "com", "ref", "opera", "imp", "sub", "dl", "cse", "cseDl", "chi", "red", "pres", "av"];
export async function creaVerbaleDl(c: CantiereApp, numero?: number) {
  const [prima, cse] = await Promise.all([
    supabase.from("verbali_dl").select("dati, documento").eq("cantiere_id", c.id).eq("stato", "emesso").order("numero", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("sopralluoghi_cantiere").select("dati").eq("cantiere_id", c.id).maybeSingle(),
  ]);
  if (prima.error) throw errore(prima.error);
  const dati: Json = {};
  const p = prima.data as { dati: Json; documento: Documento } | null;
  if (p) {
    for (const k of FISSI) if (p.dati[k] !== undefined) dati[k] = p.dati[k];
    dati.prec = p.documento.ap ?? [];
  } else {
    // primo verbale: si riusano i nomi già scritti per il verbale del CSE
    const x = (cse.data?.dati ?? {}) as { persone?: { n?: string; r?: string }[]; affidataria?: string; impreseExtra?: { id: string; n: string }[]; hd?: Json };
    const chi = (re: RegExp) => x.persone?.find(q => re.test(q.r ?? "") && !/assist/i.test(q.r ?? ""))?.n ?? "";
    const imprese = [...c.imprese.map(i => ({ id: String(i.id), n: i.nome })), ...(x.impreseExtra ?? [])];
    dati.com = x.hd?.com ?? "";
    dati.dl = chi(/dirett\w* (dei )?lavori|^\s*d\.?l\.?\s*$/i);
    dati.cse = chi(/\bcse\b|coordinat/i);
    dati.imp = (imprese.find(i => i.id === x.affidataria) ?? (imprese.length === 1 ? imprese[0] : undefined))?.n ?? "";
  }
  const { data: r, error } = await supabase.rpc("verbale_dl_nuovo", { p_cantiere: c.id, p_data: oggi(), p_dati: dati, p_numero: numero ?? null });
  if (error) throw errore(error);
  return (r as Riga).id;
}

/** Toglie i file rimasti di un cantiere già eliminato. */
export async function eliminaFotoDl(userId: string, cantiereId: string | number) {
  const base = `${userId}/${cantiereId}`;
  const { data } = await supabase.storage.from(BUCKET).list(base, { limit: 1000 });
  for (const c of data ?? []) await eliminaCartella(`${base}/${c.name}`);
}
async function eliminaCartella(cartella: string) {
  for (;;) {
    const { data } = await supabase.storage.from(BUCKET).list(cartella, { limit: 100 });
    if (!data?.length) return;
    const { data: tolti } = await supabase.storage.from(BUCKET).remove(data.map(f => `${cartella}/${f.name}`));
    if (!tolti?.length) return;
  }
}

export type ArchivioDl = Awaited<ReturnType<typeof apriVerbaleDl>>;

export async function apriVerbaleDl(
  id: string,
  cantiere: CantiereApp,
  userId: string,
  quando: { salvataggio: (s: Salvataggio) => void; ricarica: () => void }
) {
  const leggiRiga = async () => {
    const { data, error } = await supabase.from("verbali_dl").select("*").eq("id", id).maybeSingle();
    if (error) throw errore(error);
    return data as Riga | null;
  };
  const [prima, studio] = await Promise.all([leggiRiga(), leggiIntestazione(userId).catch(e => Promise.reject(errore(e)))]);
  let r = prima;
  if (!r) throw new Error("Verbale non trovato.");
  const cid = String(cantiere.id);
  const { data: dopo } = await supabase.from("verbali_dl").select("id").eq("cantiere_id", cid).gt("numero", r.numero).limit(1);

  const chiave = `${userId}/${id}`;
  let versione = r.versione;
  let salvato = testo(campi(daRiga(r))); // ultimo contenuto confermato dal server
  let conflitto: Copia | null = null;
  const scordaCopia = () => su("copie", "readwrite", s => s.delete(chiave)).catch(() => {});
  const copia = await su<Copia | undefined>("copie", "readonly", s => s.get(chiave)).catch(() => undefined);
  if (copia) {
    if (testo(copia.dati) === salvato || "dati" in copia.dati !== (r.stato === "bozza")) void scordaCopia();
    else if (copia.versione === versione) r = conCopia(r, copia.dati);
    else conflitto = copia;
  }
  const v = daRiga(r);

  let attesa: string | null = null;
  let fermo = false;
  let chiuso = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let incorso: Promise<void> | null = null;
  function programma(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void scarica(), ms);
  }
  const tieniCopia = (dati: Json) => su("copie", "readwrite", o => o.put({ chiave, versione, dati })).catch(() => {});
  function salva() {
    const x = campi(v);
    const t = testo(x);
    if (fermo || t === (attesa ?? salvato)) return;
    attesa = t;
    void tieniCopia(JSON.parse(t));
    quando.salvataggio("salvo");
    programma(1200);
  }
  async function manda(t: string) {
    const { data, error } = await supabase
      .from("verbali_dl")
      .update({ ...JSON.parse(t), versione: versione + 1 })
      .eq("id", id)
      .eq("versione", versione)
      .select("versione");
    if (error) throw errore(error);
    if (data?.length) versione += 1;
    else {
      // la risposta di un salvataggio riuscito può essersi persa: se il contenuto è il nostro, va bene così
      const ora = await leggiRiga();
      if (!ora || testo(campi(daRiga(ora))) !== t) {
        fermo = true;
        attesa = null;
        return;
      }
      versione = ora.versione;
    }
    salvato = t;
    if (attesa === t) {
      attesa = null;
      await scordaCopia();
    } else if (attesa) await tieniCopia(JSON.parse(attesa));
  }
  async function scarica(): Promise<void> {
    if (incorso) return incorso;
    incorso = (async () => {
      try {
        if (attesa) await manda(attesa);
        await foto.svuota();
        if (fermo) quando.salvataggio("conflitto");
        else if (attesa) programma(300);
        else quando.salvataggio("salvato");
      } catch (e) {
        console.error("Salvataggio verbale DL:", (e as Error).message);
        if (!chiuso) {
          quando.salvataggio("fuori");
          programma(10000);
        }
      }
    })();
    try {
      await incorso;
    } finally {
      incorso = null;
    }
  }
  const tornaRete = () => programma(0);
  window.addEventListener("online", tornaRete);

  // ---- foto: prima sul dispositivo, poi nell'archivio privato
  const memoria = new Map<string, Blob>(); // solo se il dispositivo non permette di conservarle
  const mie = `${userId}/${cid}/${id}/`;
  const chiaviFoto = async () => ((await su<IDBValidKey[]>("foto", "readonly", s => s.getAllKeys()).catch(() => [])) as string[]).filter(k => k.startsWith(mie));
  async function carica(k: string, b: Blob) {
    const { error } = await supabase.storage.from(BUCKET).upload(`${k}.jpg`, b, { upsert: true, contentType: "image/jpeg" });
    if (error) throw errore(error);
  }
  const foto = {
    nuovo: () => `${mie}f${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    async leggi(k: string): Promise<Blob | null> {
      const b = memoria.get(k) ?? (await su<Blob | undefined>("foto", "readonly", s => s.get(k)).catch(() => undefined));
      if (b) return b;
      const { data } = await supabase.storage.from(BUCKET).download(`${k}.jpg`);
      return data ?? null;
    },
    async scrivi(k: string, b: Blob) {
      try {
        await su("foto", "readwrite", s => s.put(b, k));
      } catch {
        memoria.set(k, b);
      }
      quando.salvataggio("salvo");
      programma(400);
    },
    async elimina(f: string) {
      for (const k of [f, `${f}_o`]) {
        memoria.delete(k);
        await su("foto", "readwrite", s => s.delete(k)).catch(() => {});
      }
      await supabase.storage.from(BUCKET).remove([`${f}.jpg`, `${f}_o.jpg`]);
    },
    async svuota() {
      for (const k of await chiaviFoto()) {
        const b = await su<Blob | undefined>("foto", "readonly", s => s.get(k));
        if (!b) continue;
        await carica(k, b);
        const ora = await su<Blob | undefined>("foto", "readonly", s => s.get(k));
        if (ora && ora.size === b.size) await su("foto", "readwrite", s => s.delete(k));
      }
      for (const [k, b] of [...memoria]) {
        await carica(k, b);
        if (memoria.get(k) === b) memoria.delete(k);
      }
    },
  };
  /** Aspetta che tutto sia sul server prima di un passaggio che non torna indietro. */
  async function tuttoSalvo() {
    clearTimeout(timer);
    await incorso;
    if (attesa) await scarica();
    clearTimeout(timer);
    if (fermo) throw new Error("Il verbale è cambiato su un altro dispositivo: ricarica la pagina.");
    if (attesa) throw new Error("Non riesco a salvare: controlla la rete e riprova.");
  }
  if (!conflitto) programma(500); // foto rimaste in coda dall'ultima volta

  return {
    v,
    ultimo: !dopo?.length,
    studio,
    intestazione: () => leggiIntestazione(userId),
    cantiere,
    conflitto,
    async risolviConflitto(tieni: "dispositivo" | "salvata") {
      if (!conflitto) return;
      if (tieni === "salvata") await scordaCopia();
      else await su("copie", "readwrite", o => o.put({ ...conflitto!, versione }));
      quando.ricarica();
    },
    salva,
    foto,
    async meteo(la: number, lo: number) {
      const { data } = await supabase.auth.getSession();
      const q = await fetch(`/api/meteo?la=${la.toFixed(2)}&lo=${lo.toFixed(2)}`, {
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      });
      return q.ok ? ((await q.json()) as { simbolo: string; temperatura: number; vento: number }) : null;
    },
    /** Prima firma: il server congela il testo. Se fallisce, nulla cambia. */
    async emetti(doc: Documento) {
      await tuttoSalvo();
      await foto.svuota();
      const { data, error } = await supabase.rpc("verbale_dl_emetti", {
        p_id: id,
        p_versione: versione,
        p_data: v.d,
        p_dati: v.dati,
        p_documento: doc,
      });
      let x = data as Riga | null;
      if (error) {
        const ora = await leggiRiga().catch(() => null); // può essere riuscita anche se la risposta non è arrivata
        if (ora?.stato !== "emesso") throw errore(error);
        x = ora;
      }
      versione = x!.versione;
      v.stato = "emesso";
      v.doc = x!.documento;
      v.fi = {};
      v.inv = null;
      salvato = testo(campi(v));
      await scordaCopia();
    },
    statoInvio: () => statoInvio(id, cid),
    /** Spedisce il PDF per email; il server registra l'invio sul verbale. */
    async spedisci(m: Messaggio, passo: (t: string) => void) {
      await tuttoSalvo();
      const x = await spedisci("dl", id, cid, m, passo);
      if (x.invio && x.versione) {
        v.inv = x.invio;
        versione = x.versione;
        salvato = testo(campi(v));
      }
    },
    async riapri() {
      await tuttoSalvo();
      const { error } = await supabase.rpc("verbale_dl_riapri", { p_id: id, p_versione: versione });
      if (error && (await leggiRiga().catch(() => null))?.stato !== "bozza") throw errore(error);
      fermo = true;
      await scordaCopia();
      quando.ricarica();
    },
    async elimina() {
      clearTimeout(timer);
      await incorso;
      const { data, error } = await supabase.from("verbali_dl").delete().eq("id", id).eq("stato", "bozza").select("id");
      if (error) throw errore(error);
      if (!data?.length) throw new Error("La bozza non è stata eliminata: ricarica la pagina.");
      fermo = true;
      attesa = null;
      await scordaCopia();
      memoria.clear();
      for (const k of await chiaviFoto()) await su("foto", "readwrite", s => s.delete(k)).catch(() => {});
      await eliminaCartella(mie.slice(0, -1)).catch(() => {});
    },
    async chiudi() {
      chiuso = true;
      window.removeEventListener("online", tornaRete);
      clearTimeout(timer);
      await incorso;
      if (attesa) await scarica();
      clearTimeout(timer);
    },
    daSalvare: () => !!attesa,
  };
}
