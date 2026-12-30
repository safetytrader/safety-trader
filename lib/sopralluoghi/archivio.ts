import { supabase } from "@/lib/supabaseClient";
import { leggiIntestazione } from "@/lib/intestazione";
import { spedisci, statoInvio, type Messaggio } from "@/lib/invio/client";

/* Dati dei sopralluoghi: lettura e salvataggio su Supabase, con copia sul dispositivo finché la rete non conferma. */

export const BUCKET_FOTO = "sopralluoghi";

type Json = Record<string, unknown>;
export type Verbale = Json & {
  id: string;
  n: number;
  d: string;
  stato: "bozza" | "emesso";
  doc?: unknown;
  hd?: unknown;
  fi: Json;
  im?: unknown;
  inv?: unknown;
};
export type Punto = Json & { id: string; n: number; ch?: number };
type ImpresaElenco = { id: string; n: string; rm?: string; man?: boolean; aff?: boolean; ru?: string };
export type Stato = {
  cn: string;
  i: number;
  tab: number;
  v: Verbale[];
  p: Punto[];
  rub: Json[];
  db: ImpresaElenco[];
  aff: string;
  hd: Json;
};
export type CantiereApp = {
  id: string | number;
  nome: string;
  indirizzo?: string;
  imprese: { id: string | number; nome: string }[];
};
export type Salvataggio = "salvato" | "salvo" | "fuori" | "conflitto";
type Copia = { chiave: string; versione: number; dati: Json };

const RETE = "Serve la connessione a internet. Riprova quando torna la rete.";

function spiega(messaggio: string) {
  if (/fetch|network|load failed/i.test(messaggio)) return RETE;
  if (/schema cache|does not exist|could not find/i.test(messaggio))
    return "Il modulo sopralluoghi non è ancora attivo nel database: va eseguita la migrazione 20261228190000_sopralluoghi.sql.";
  if (/sopralluoghi_una_bozza_idx/.test(messaggio)) return "C'è già un sopralluogo in bozza per questo cantiere: ricarica la pagina.";
  return messaggio;
}
const errore = (e: unknown) => new Error(spiega(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)));

/** Testo con le chiavi in ordine: il database riordina i campi, il confronto non deve accorgersene. */
function testo(x: unknown): string {
  return JSON.stringify(x, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v
  );
}

// ---- copia sul dispositivo
let dbp: Promise<IDBDatabase> | null = null;
function locale() {
  return (dbp ??= new Promise<IDBDatabase>((ok, no) => {
    const q = indexedDB.open("safetytrader-sopralluoghi", 1);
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

// ---- forma nel database <-> forma usata dal motore
type Riga = {
  id: string;
  numero: number;
  data: string;
  stato: "bozza" | "emesso";
  bozza: Json;
  documento: unknown;
  intestazione: unknown;
  firme: Json;
  mancata_firma: unknown;
  invio: unknown;
  versione: number;
  riaperture?: number;
};
/** Riunione proposta a sette giorni dal sopralluogo. */
function traSetteGiorni(d: string) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + 7);
  return x.toISOString().slice(0, 10);
}
const VUOTO = (data: string) => ({ l: "", part: [], imp: [], att: [], pros: [], arg: [], pa: {}, rie: [{}, {}, {}], psc: "", pscm: "", nx: { d: traSetteGiorni(data), l: "", o: "" } });
function daRiga(r: Riga): Verbale {
  const v: Verbale = { ...VUOTO(r.data), ...r.bozza, id: r.id, n: r.numero, d: r.data, stato: r.stato, fi: r.firme ?? {} };
  if (r.stato === "emesso") Object.assign(v, { doc: r.documento, hd: r.intestazione ?? {} });
  if (r.mancata_firma) v.im = r.mancata_firma;
  if (r.invio) v.inv = r.invio;
  if (r.riaperture) v.riap = r.riaperture;
  return v;
}
function bozzaDi(v: Verbale): Json {
  const b: Json = { ...v };
  for (const k of ["id", "n", "d", "stato", "doc", "hd", "fi", "im", "inv", "riap"]) delete b[k];
  return b;
}
/** Solo i campi che in quello stato possono cambiare. */
const campi = (v: Verbale): Json =>
  v.stato === "bozza"
    ? { data: v.d, bozza: bozzaDi(v) }
    : { firme: v.fi, mancata_firma: v.im ?? null, invio: v.inv ?? null };

/** Se un'impresa ha cambiato nome in SafetyTrader, la bozza segue il nome nuovo. */
function rinomina(v: Verbale, elenco: ImpresaElenco[]) {
  const nuovi = new Map<string, string>();
  for (const i of (v.imp as ImpresaElenco[]) ?? []) {
    const x = elenco.find(e => e.id === i.id);
    if (x && i.n && x.n !== i.n) nuovi.set(i.n, x.n);
  }
  if (!nuovi.size) return;
  const cambia = (o: unknown): void => {
    if (!o || typeof o !== "object") return;
    const r = o as Json;
    if (typeof r.i === "string" && nuovi.has(r.i)) r.i = nuovi.get(r.i);
    Object.values(r).forEach(cambia);
  };
  cambia(v.att);
  cambia(v.arg);
  cambia(v.pros);
}

export type RigaElenco = {
  id: string;
  numero: number;
  data: string;
  ora: string;
  imprese: string[];
  rilievi: number;
  aperti: number;
  gravi: number;
  scaduti: number;
  firmati: string[];
  mancano: string[];
  stato: "bozza" | "riaperto" | "firme" | "inviare" | "aperti" | "chiuso";
  inviato: boolean;
};
type AttivitaV = { t?: string; z?: string; a?: Record<string, string> };

/** Righe dell'elenco nella pagina del cantiere, dal verbale più recente. */
export async function elencoSopralluoghi(cantiereId: string | number): Promise<RigaElenco[]> {
  const [verbali, punti] = await Promise.all([
    supabase
      .from("sopralluoghi")
      .select("id, numero, data, stato, bozza, firme, mancata_firma, invio, riaperture")
      .eq("cantiere_id", cantiereId)
      .order("numero", { ascending: false }),
    supabase.from("sopralluogo_punti").select("sopralluogo_id, dati").eq("cantiere_id", cantiereId).is("chiuso_nel_numero", null),
  ]);
  const err = verbali.error || punti.error;
  if (err) throw errore(err);
  const righe = (verbali.data ?? []) as unknown as Riga[];
  const conNo = righe.some(r => ((r.bozza.att ?? []) as AttivitaV[]).some(a => Object.values(a.a ?? {}).includes("n")));
  const [{ firme }, quantiNo] = await Promise.all([
    import("./firme"),
    conNo ? import("./riconosci").then(m => m.quantiNo) : Promise.resolve(() => 0),
  ]);
  const o = new Date();
  const oggi = `${o.getFullYear()}-${String(o.getMonth() + 1).padStart(2, "0")}-${String(o.getDate()).padStart(2, "0")}`;
  return righe.map(r => {
    const v = daRiga(r) as Verbale & { oi?: string; att: AttivitaV[]; arg: { tipo?: string }[]; imp: { n: string; p?: boolean }[] };
    const miei = (punti.data ?? []).filter(p => p.sopralluogo_id === r.id).map(p => p.dati as { g?: number; s?: string; tipo?: string });
    const f = firme(v) as { manca: string[]; imOk: boolean; ok: (p: unknown) => boolean; coord: { n: string }[]; im: { n: string }[]; alt: { n: string }[] };
    return {
      id: r.id,
      numero: r.numero,
      data: r.data,
      ora: v.oi ?? "",
      imprese: v.imp.filter(i => i.p).map(i => i.n),
      rilievi:
        v.att.reduce((n, a) => n + quantiNo(a as never), 0) +
        v.arg.filter(a => a.tipo === "Rilievo" || a.tipo === "Richiesta documenti").length,
      aperti: miei.length,
      gravi: miei.filter(p => (p.g ?? 0) >= 3).length,
      scaduti: miei.filter(p => p.s && p.s < oggi).length,
      firmati: r.stato === "bozza" ? [] : [...f.coord, ...f.im, ...f.alt].filter(f.ok).map(p => p.n),
      mancano: r.stato === "bozza" ? [] : f.manca,
      // chiuso come nel verbale: firme complete (o inviato se l'impresa non ha firmato) e nessun punto aperto
      stato:
        r.stato === "bozza"
          ? r.riaperture
            ? "riaperto"
            : "bozza"
          : f.manca.length
            ? "firme"
            : !f.imOk && !r.invio
              ? "inviare"
              : miei.length
                ? "aperti"
                : "chiuso",
      inviato: !!r.invio,
    };
  });
}

export async function creaSopralluogo(cantiereId: string | number, numero?: number) {
  const o = new Date();
  const data = `${o.getFullYear()}-${String(o.getMonth() + 1).padStart(2, "0")}-${String(o.getDate()).padStart(2, "0")}`;
  const { data: r, error } = await supabase.rpc("sopralluogo_nuovo", { p_cantiere: cantiereId, p_data: data, p_numero: numero ?? null });
  if (error) throw errore(error);
  return r as Riga;
}

/** Toglie i file rimasti di un cantiere già eliminato (le regole del database non lo permettono prima). */
export async function eliminaFotoCantiere(userId: string, cantiereId: string | number) {
  const base = `${userId}/${cantiereId}`;
  const { data: cartelle } = await supabase.storage.from(BUCKET_FOTO).list(base, { limit: 1000 });
  for (const c of cartelle ?? []) await eliminaCartella(`${base}/${c.name}`);
}
async function eliminaCartella(cartella: string) {
  for (;;) {
    const { data } = await supabase.storage.from(BUCKET_FOTO).list(cartella, { limit: 100 });
    if (!data?.length) return;
    const { data: tolti } = await supabase.storage.from(BUCKET_FOTO).remove(data.map(f => `${cartella}/${f.name}`));
    if (!tolti?.length) return;
  }
}

export type Archivio = Awaited<ReturnType<typeof apriArchivio>>;

export async function apriArchivio(
  cantiere: CantiereApp,
  userId: string,
  quando: { salvataggio: (s: Salvataggio) => void; ricarica: () => void }
) {
  const cid = String(cantiere.id);
  const [verbali, punti, cant, studio] = await Promise.all([
    supabase.from("sopralluoghi").select("*").eq("cantiere_id", cid).order("numero"),
    supabase.from("sopralluogo_punti").select("codice, dati, chiuso_nel_numero").eq("cantiere_id", cid).order("created_at"),
    supabase.from("sopralluoghi_cantiere").select("dati").eq("cantiere_id", cid).maybeSingle(),
    leggiIntestazione(userId).catch(e => Promise.reject(errore(e))),
  ]);
  const err = verbali.error || punti.error || cant.error;
  if (err) throw errore(err);

  const righe = (verbali.data ?? []) as Riga[];
  const conf = (cant.data?.dati ?? {}) as { persone?: Json[]; impreseExtra?: ImpresaElenco[]; affidataria?: string; hd?: Json };
  const versioni = new Map(righe.map(r => [r.id, r.versione]));
  const elenco: ImpresaElenco[] = [
    ...cantiere.imprese.map(i => ({ id: String(i.id), n: i.nome })),
    ...(conf.impreseExtra ?? []).map(i => ({ ...i, man: true })),
  ];

  // modifiche rimaste su questo dispositivo dall'ultima volta
  const chiaveDi = (id: string) => `${userId}/${id}`;
  let conflitto: Copia | null = null;
  const v = righe.map(daRiga);
  for (const [k, r] of righe.entries()) {
    const c = await su<Copia | undefined>("copie", "readonly", s => s.get(chiaveDi(r.id))).catch(() => undefined);
    if (!c) continue;
    if (testo(c.dati) === testo(campi(v[k]))) void scordaCopia(r.id);
    else if (c.versione === r.versione && ("bozza" in c.dati) === (r.stato === "bozza")) v[k] = daRiga({ ...r, ...c.dati } as Riga);
    // emesso o riaperto altrove: le modifiche o le firme rimaste qui valgono per il testo di prima
    else if (("bozza" in c.dati) !== (r.stato === "bozza")) void scordaCopia(r.id);
    else conflitto = c;
  }
  v.filter(x => x.stato === "bozza").forEach(x => rinomina(x, elenco));

  const stato: Stato = {
    cn: cantiere.nome,
    i: Math.max(0, v.length - 1),
    tab: 0,
    v,
    p: (punti.data ?? []).map(p => ({ ...(p.dati as Json), id: p.codice, ...(p.chiuso_nel_numero ? { ch: p.chiuso_nel_numero } : {}) }) as Punto),
    rub: conf.persone ?? [],
    db: elenco,
    aff: conf.affidataria ?? (cantiere.imprese.length === 1 ? String(cantiere.imprese[0].id) : ""),
    hd: { ind: cantiere.indirizzo || "", ...(conf.hd ?? {}) },
  };

  // ---- salvataggio
  const salvati = new Map<string, string>(); // ultimo contenuto confermato dal server
  righe.forEach(r => salvati.set(r.id, testo(campi(daRiga(r)))));
  salvati.set("cantiere", testo(datiCantiere(stato)));
  const attesa = new Map<string, string>();
  const fermi = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let incorso: Promise<void> | null = null;
  let chiuso = false;

  function datiCantiere(s: Stato) {
    return {
      persone: s.rub,
      impreseExtra: s.db.filter(i => i.man).map(i => ({ id: i.id, n: i.n, rm: i.rm ?? "" })),
      affidataria: s.aff,
      hd: s.hd,
    };
  }
  async function scordaCopia(id: string) {
    await su("copie", "readwrite", s => s.delete(chiaveDi(id))).catch(() => {});
  }
  function programma(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void scarica(), ms);
  }
  function salva(s: Stato, corrente: Verbale) {
    const nuovi: [string, unknown][] = [["cantiere", datiCantiere(s)], [corrente.id, campi(corrente)]];
    for (const [k, x] of nuovi) {
      const t = testo(x);
      if (fermi.has(k)) continue;
      if (t === (attesa.get(k) ?? salvati.get(k))) continue;
      attesa.set(k, t);
      if (k === corrente.id)
        void su("copie", "readwrite", o => o.put({ chiave: chiaveDi(k), versione: versioni.get(k) ?? 1, dati: x })).catch(() => {});
    }
    if (attesa.size) {
      quando.salvataggio("salvo");
      programma(1200);
    }
  }
  async function manda(k: string, t: string) {
    const dati = JSON.parse(t);
    if (k === "cantiere") {
      const { error } = await supabase.from("sopralluoghi_cantiere").upsert({ cantiere_id: cid, user_id: userId, dati, updated_at: new Date().toISOString() });
      if (error) throw errore(error);
    } else {
      const n = versioni.get(k) ?? 1;
      const { data, error } = await supabase.from("sopralluoghi").update({ ...dati, versione: n + 1 }).eq("id", k).eq("versione", n).select("versione");
      if (error) throw errore(error);
      if (!data?.length) {
        // la risposta di un salvataggio riuscito può essersi persa: se il contenuto è il nostro, va bene così
        const { data: ora, error: e2 } = await supabase.from("sopralluoghi").select("*").eq("id", k).maybeSingle();
        if (e2) throw errore(e2);
        if (!ora || testo(campi(daRiga(ora as Riga))) !== t) {
          fermi.add(k);
          attesa.delete(k);
          quando.salvataggio("conflitto");
          return;
        }
        versioni.set(k, (ora as Riga).versione);
      } else versioni.set(k, n + 1);
    }
    salvati.set(k, t);
    if (attesa.get(k) === t) {
      attesa.delete(k);
      if (k !== "cantiere") await scordaCopia(k);
    } else if (attesa.has(k)) {
      // nel frattempo è cambiato: la copia locale riparte dalla nuova versione
      const x = JSON.parse(attesa.get(k)!);
      await su("copie", "readwrite", o => o.put({ chiave: chiaveDi(k), versione: versioni.get(k)!, dati: x })).catch(() => {});
    }
  }
  async function scarica(): Promise<void> {
    if (incorso) return incorso;
    incorso = (async () => {
      try {
        for (const [k, t] of [...attesa]) await manda(k, t);
        await foto.svuota();
        if (fermi.size) quando.salvataggio("conflitto");
        else if (attesa.size) programma(300);
        else quando.salvataggio("salvato");
      } catch (e) {
        console.error("Salvataggio sopralluogo:", (e as Error).message);
        if (!chiuso) {
          quando.salvataggio(fermi.size ? "conflitto" : "fuori");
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
  async function carica(k: string, b: Blob) {
    const { error } = await supabase.storage.from(BUCKET_FOTO).upload(`${k}.jpg`, b, { upsert: true, contentType: "image/jpeg" });
    if (error) throw errore(error);
  }
  const mie = `${userId}/${cid}/`;
  const foto = {
    nuovo: (sopralluogoId: string) => `${mie}${sopralluogoId}/f${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    async leggi(k: string): Promise<Blob | null> {
      const b = memoria.get(k) ?? (await su<Blob | undefined>("foto", "readonly", s => s.get(k)).catch(() => undefined));
      if (b) return b;
      const { data } = await supabase.storage.from(BUCKET_FOTO).download(`${k}.jpg`);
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
    async elimina(id: string) {
      for (const k of [id, `${id}_o`]) {
        memoria.delete(k);
        await su("foto", "readwrite", s => s.delete(k)).catch(() => {});
      }
      await supabase.storage.from(BUCKET_FOTO).remove([`${id}.jpg`, `${id}_o.jpg`]);
    },
    async svuota() {
      const chiavi = ((await su<IDBValidKey[]>("foto", "readonly", s => s.getAllKeys()).catch(() => [])) as string[]).filter(k => k.startsWith(mie));
      for (const k of chiavi) {
        const b = await su<Blob | undefined>("foto", "readonly", s => s.get(k));
        if (!b) continue;
        await carica(k, b);
        // se intanto è stata rifatta (data o coordinate corrette) resta in coda
        const ora = await su<Blob | undefined>("foto", "readonly", s => s.get(k));
        if (ora && ora.size === b.size) await su("foto", "readwrite", s => s.delete(k));
      }
      for (const [k, b] of [...memoria]) {
        if (!k.startsWith(mie)) continue;
        await carica(k, b);
        if (memoria.get(k) === b) memoria.delete(k);
      }
    },
  };

  async function eliminaBozza(x: Verbale) {
    clearTimeout(timer);
    await incorso;
    attesa.delete(x.id);
    const cartella = `${mie}${x.id}`;
    const { data, error } = await supabase.from("sopralluoghi").delete().eq("id", x.id).eq("stato", "bozza").select("id");
    if (error) throw errore(error);
    if (!data?.length) throw new Error("La bozza non è stata eliminata: ricarica la pagina.");
    fermi.add(x.id);
    await scordaCopia(x.id);
    const chiavi = (await su<IDBValidKey[]>("foto", "readonly", s => s.getAllKeys()).catch(() => [])) as string[];
    for (const k of chiavi) if (k.startsWith(cartella)) await su("foto", "readwrite", s => s.delete(k)).catch(() => {});
    await eliminaCartella(cartella).catch(() => {});
  }

  if (!conflitto) programma(500); // foto rimaste in coda dall'ultima volta

  return {
    stato,
    studio,
    intestazione: () => leggiIntestazione(userId),
    conflitto,
    async risolviConflitto(tieni: "dispositivo" | "salvata") {
      if (!conflitto) return;
      const id = conflitto.chiave.split("/")[1];
      if (tieni === "salvata") await scordaCopia(id);
      else await su("copie", "readwrite", o => o.put({ ...conflitto!, versione: versioni.get(id) ?? 1 }));
      quando.ricarica();
    },
    salva,
    foto,
    async meteo(la: number, lo: number) {
      const { data } = await supabase.auth.getSession();
      const r = await fetch(`/api/meteo?la=${la.toFixed(2)}&lo=${lo.toFixed(2)}`, {
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      });
      return r.ok ? ((await r.json()) as { simbolo: string; temperatura: number; vento: number }) : null;
    },
    statoInvio: (id: string) => statoInvio(id, cid),
    /** Spedisce il PDF per email; il server registra l'invio sul verbale. */
    async spedisci(x: Verbale, m: Messaggio, passo: (t: string) => void) {
      clearTimeout(timer);
      await incorso;
      if (attesa.size) await scarica();
      clearTimeout(timer);
      if (fermi.has(x.id)) throw new Error("Il verbale è cambiato su un altro dispositivo: ricarica la pagina.");
      if (attesa.has(x.id)) throw new Error("Non riesco a salvare: controlla la rete e riprova.");
      const r = await spedisci("cse", x.id, cid, m, passo);
      if (r.invio && r.versione) {
        x.inv = r.invio;
        versioni.set(x.id, r.versione);
        salvati.set(x.id, testo(campi(x)));
      }
    },
    async nuovo() {
      const r = await creaSopralluogo(cid);
      versioni.set(r.id, r.versione);
      return r;
    },
    async elimina(x: Verbale) {
      await eliminaBozza(x);
      quando.ricarica();
    },
    /** Blocca il testo sul server insieme ai punti aperti. Se fallisce, nulla cambia. */
    async emetti(x: Verbale, nuovi: Punto[], aggiornati: Punto[]) {
      clearTimeout(timer);
      await incorso;
      if (fermi.has(x.id)) throw new Error("La bozza è stata modificata su un altro dispositivo: ricarica la pagina.");
      await foto.svuota();
      const pulito = (p: Punto) => {
        const { id: _i, ch: _c, ...dati } = p;
        void _i;
        void _c;
        return dati;
      };
      const { data, error } = await supabase.rpc("sopralluogo_emetti", {
        p_id: x.id,
        p_versione: versioni.get(x.id) ?? 1,
        p_data: x.d,
        p_bozza: bozzaDi(x),
        p_documento: x.doc,
        p_intestazione: x.hd ?? {},
        p_nuovi: nuovi.map(p => ({ codice: p.id, dati: pulito(p) })),
        p_aggiornati: aggiornati.map(p => ({ codice: p.id, dati: pulito(p), chiuso: p.ch != null })),
      });
      let r = data as Riga | null;
      if (error) {
        // l'emissione può essere riuscita anche se la risposta non è arrivata
        const { data: ora } = await supabase.from("sopralluoghi").select("*").eq("id", x.id).maybeSingle();
        r = (ora as Riga | null)?.stato === "emesso" ? (ora as Riga) : null;
        if (!r) {
          programma(500);
          throw errore(error);
        }
      }
      versioni.set(x.id, r!.versione);
      attesa.delete(x.id);
      salvati.set(x.id, testo(campi(x)));
      await scordaCopia(x.id);
      if (attesa.size) programma(300);
    },
    /** Riporta in bozza un verbale firmato e non ancora inviato. Le firme decadono. Se c'è la bozza successiva, prima la elimina. */
    async riapri(x: Verbale, dopo?: Verbale) {
      clearTimeout(timer);
      await incorso;
      if (attesa.size) await scarica();
      clearTimeout(timer);
      if (fermi.has(x.id)) throw new Error("Il verbale è cambiato su un altro dispositivo: ricarica la pagina.");
      if (attesa.has(x.id)) throw new Error("Non riesco a salvare: controlla la rete e riprova.");
      if (dopo) {
        // prima di togliere la bozza controllo che il verbale si possa davvero riaprire
        const { data: ora, error: e } = await supabase.from("sopralluoghi").select("stato, versione, invio").eq("id", x.id).maybeSingle();
        if (e) throw errore(e);
        if (ora?.stato !== "emesso" || ora.invio || ora.versione !== (versioni.get(x.id) ?? 1))
          throw new Error("Il verbale è cambiato su un altro dispositivo: ricarica la pagina.");
        await eliminaBozza(dopo);
      }
      const { error } = await supabase.rpc("sopralluogo_riapri", { p_id: x.id, p_versione: versioni.get(x.id) ?? 1 });
      if (error) {
        // la riapertura può essere riuscita anche se la risposta non è arrivata
        const { data: ora } = await supabase.from("sopralluoghi").select("stato").eq("id", x.id).maybeSingle();
        if (ora?.stato !== "bozza") {
          if (dopo) quando.ricarica(); // la bozza non c'è più: la pagina va riletta
          throw errore(error);
        }
      }
      fermi.add(x.id);
      await scordaCopia(x.id);
      quando.ricarica();
    },
    async chiudi() {
      chiuso = true;
      window.removeEventListener("online", tornaRete);
      clearTimeout(timer);
      await incorso;
      if (attesa.size) await scarica();
      clearTimeout(timer);
    },
    daSalvare: () => attesa.size > 0,
  };
}
