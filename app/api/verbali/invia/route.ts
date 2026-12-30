import type { SupabaseClient, User } from "@supabase/supabase-js";
import { componiIntestazione, type DatiIntestazione } from "@/lib/intestazione";
import { indirizzo, mailHtml, mailTesto, MAX_DESTINATARI, unaRiga, type DatiMail } from "@/lib/invio/email";
import { firme } from "@/lib/sopralluoghi/firme";
import { createSupabaseAdmin } from "@/lib/supabaseAdmin";
import { createSupabaseServer, getBearerToken } from "@/lib/supabaseServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POSTA = "https://api.resend.com/emails";
const ARCHIVIO = "verbali-inviati";
const MAX_AL_GIORNO = 30; // per utente
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPI = {
  cse: { tabella: "sopralluoghi", campi: "id, cantiere_id, numero, data, stato, versione, bozza, firme, mancata_firma, invio", titolo: "Verbale di Coordinamento e Sopralluogo" },
  dl: { tabella: "verbali_dl", campi: "id, cantiere_id, numero, data, stato, versione, fir:documento->fir, firme, invio", titolo: "Verbale di sopralluogo della direzione lavori" },
} as const;
type Tipo = keyof typeof TIPI;
type Verbale = {
  id: string;
  cantiere_id: string;
  numero: number;
  data: string;
  stato: string;
  bozza?: Record<string, unknown>;
  fir?: { k: string; op?: boolean }[] | null;
  firme: Record<string, unknown> | null;
  mancata_firma?: unknown;
  invio: unknown;
};
type Invio = {
  id: string;
  user_id: string;
  verbale_id: string;
  a: string[];
  cc: string[];
  copia_a: string | null;
  oggetto: string;
  testo: string;
  file: string;
  nome_file: string;
  stato: "in_corso" | "inviata" | "errore";
  esito: string | null;
  servizio_id: string | null;
  created_at: string;
  inviata_at: string | null;
};
class Rifiuto extends Error {
  constructor(messaggio: string, public stato = 400, public definitivo = true) {
    super(messaggio);
  }
}

const chiave = () => (process.env.RESEND_API_KEY ?? "").trim();
const mittente = () => indirizzo(process.env.VERBALI_EMAIL) ?? "verbali@safetytrader.it";
const dataIt = (d: string) => d.split("-").reverse().join("/");

async function accesso(request: Request) {
  const token = getBearerToken(request);
  if (!token) throw new Rifiuto("Sessione scaduta: accedi di nuovo.", 401);
  const db = createSupabaseServer(token); // vede solo i dati dell'utente
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Rifiuto("Sessione scaduta: accedi di nuovo.", 401);
  return { db, user: data.user };
}
async function conto(db: SupabaseClient, user: User) {
  const [p, s] = await Promise.all([
    db.from("profiles").select("status, nome, cognome, societa, sede_via, sede_cap, sede_citta").eq("id", user.id).maybeSingle(),
    db.from("sopralluoghi_studio").select("dati").eq("user_id", user.id).maybeSingle(),
  ]);
  if (p.error || s.error) throw new Rifiuto("Non riesco a leggere i dati dell'account: riprova.", 503);
  const { status, ...base } = (p.data ?? {}) as Record<string, string>;
  if (status !== "approved") throw new Rifiuto("Account non abilitato all'invio.", 403);
  const dati = { ...base, ...((s.data?.dati ?? {}) as Partial<DatiIntestazione>) } as Partial<DatiIntestazione>;
  return { testa: componiIntestazione(dati), rispostaA: indirizzo(dati.mail) ?? indirizzo(user.email) ?? "" };
}
async function leggiVerbale(db: SupabaseClient, tipo: Tipo, id: string) {
  const { data, error } = await db.from(TIPI[tipo].tabella).select(TIPI[tipo].campi).eq("id", id).maybeSingle();
  if (error) throw new Rifiuto("Non riesco a leggere il verbale: riprova.", 503);
  if (!data) throw new Rifiuto("Verbale non trovato.", 404);
  return data as unknown as Verbale;
}
function firmato(tipo: Tipo, v: Verbale) {
  if (v.stato !== "emesso") return false;
  const fi = v.firme ?? {};
  if (tipo === "dl") return !!v.fir?.length && v.fir.every(f => f.op || fi[f.k]);
  return !(firme({ part: [], ...v.bozza, fi, im: v.mancata_firma ?? undefined }) as { manca: string[] }).manca.length;
}
const risposta = (e: unknown) => {
  if (e instanceof Rifiuto) return Response.json({ error: e.message, definitivo: e.definitivo }, { status: e.stato });
  console.error("Invio verbale:", e instanceof Error ? e.message : e);
  return Response.json({ error: "Invio non riuscito: riprova tra poco.", definitivo: false }, { status: 500 });
};

/** Se l'invio è attivo, gli invii già fatti di questo verbale e gli indirizzi già usati nel cantiere. */
export async function GET(request: Request) {
  try {
    const { db, user } = await accesso(request);
    const p = new URL(request.url).searchParams;
    const id = p.get("id") ?? "";
    const cantiere = p.get("cantiere") ?? "";
    if (!UUID.test(id) || !UUID.test(cantiere)) throw new Rifiuto("Richiesta non valida.");
    const [io, usati, suoi] = await Promise.all([
      conto(db, user),
      db.from("verbali_invii").select("a, cc").eq("cantiere_id", cantiere).eq("stato", "inviata").order("created_at", { ascending: false }).limit(30),
      db.from("verbali_invii").select("*").eq("verbale_id", id).order("created_at", { ascending: false }).limit(20),
    ]);
    if (usati.error || suoi.error) throw new Rifiuto("Non riesco a leggere gli invii: riprova.", 503);
    const invii = (suoi.data ?? []) as Invio[];
    // consegna: il servizio la comunica dopo qualche secondo, quindi si chiede quando si riapre la pagina
    const daChiedere = invii.filter(x => x.stato === "inviata" && x.servizio_id && !["delivered", "opened", "clicked", "bounced", "complained"].includes(x.esito ?? "")).slice(0, 4);
    if (chiave() && daChiedere.length) {
      await Promise.all(
        daChiedere.map(async x => {
          try {
            const r = await fetch(`${POSTA}/${x.servizio_id}`, { headers: { Authorization: `Bearer ${chiave()}` }, signal: AbortSignal.timeout(5000) });
            const esito = r.ok ? ((await r.json()) as { last_event?: string }).last_event : null;
            if (!esito || esito === x.esito) return;
            x.esito = esito;
            await createSupabaseAdmin().from("verbali_invii").update({ esito }).eq("id", x.id);
          } catch {
            /* lo stato di consegna è un di più: senza, resta «inviata» */
          }
        })
      );
    }
    const rubrica = [...new Set(((usati.data ?? []) as Pick<Invio, "a" | "cc">[]).flatMap(x => [...x.a, ...x.cc]))].slice(0, 12);
    return Response.json({
      attivo: !!chiave() && !!io.rispostaA,
      da: mittente(),
      rispostaA: io.rispostaA,
      chi: io.testa.chi ?? io.testa.n ?? "",
      firma: [io.testa.chi, io.testa.n !== io.testa.chi ? io.testa.n : ""].filter(Boolean).join("\n"),
      rubrica,
      invii: invii.map(({ id, a, cc, copia_a, stato, esito, file, nome_file, created_at, inviata_at }) => ({ id, a, cc, copia: !!copia_a, stato, esito, file, nome: nome_file, quando: inviata_at ?? created_at })),
    });
  } catch (e) {
    return risposta(e);
  }
}

export async function POST(request: Request) {
  try {
    if (!chiave()) throw new Rifiuto("L'invio per email non è ancora attivo.", 503);
    const { db, user } = await accesso(request);
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const tipo = b.tipo as Tipo;
    const id = String(b.id ?? "");
    const chi = String(b.chiave ?? "").toLowerCase();
    if (!Object.hasOwn(TIPI, tipo) || !UUID.test(id) || !UUID.test(chi)) throw new Rifiuto("Richiesta non valida.");
    const [io, v] = await Promise.all([conto(db, user), leggiVerbale(db, tipo, id)]);
    if (!io.rispostaA) throw new Rifiuto("Scrivi la tua email nelle impostazioni account: serve per le risposte.");
    if (!firmato(tipo, v)) throw new Rifiuto("Mancano le firme: il verbale non si può ancora inviare.");
    const { data: c } = await db.from("cantieri").select("nome").eq("id", v.cantiere_id).maybeSingle();
    if (!c) throw new Rifiuto("Cantiere non trovato.", 404);

    const admin = createSupabaseAdmin();
    let riga: Invio;
    const { data: gia } = await admin.from("verbali_invii").select("*").eq("id", chi).maybeSingle();
    if (gia) {
      // stessa richiesta ripetuta (rete caduta, doppio tocco): vale il contenuto della prima
      riga = gia as Invio;
      if (riga.user_id !== user.id || riga.verbale_id !== id) throw new Rifiuto("Richiesta non valida.");
      if (riga.stato === "errore") throw new Rifiuto("Questo invio non è riuscito: riaprilo e riprova.");
    } else {
      const elenco = (x: unknown) => (Array.isArray(x) ? x.slice(0, 50) : []).map(y => indirizzo(y) ?? (() => { throw new Rifiuto(`Indirizzo non valido: ${unaRiga(y, 80)}`); })());
      const a = [...new Set(elenco(b.a))];
      const cc = [...new Set(elenco(b.cc))].filter(x => !a.includes(x));
      if (!a.length) throw new Rifiuto("Scrivi almeno un destinatario.");
      if (a.length + cc.length > MAX_DESTINATARI) throw new Rifiuto(`Al massimo ${MAX_DESTINATARI} destinatari per invio.`);
      const oggetto = unaRiga(b.oggetto, 200);
      const testo = String(b.testo ?? "").replace(/\r/g, "").trim().slice(0, 6000);
      if (!oggetto || !testo) throw new Rifiuto("Oggetto e testo non possono essere vuoti.");
      const nome = unaRiga(b.nome, 150).replace(/[^\p{L}\p{N} ._-]/gu, "_");
      if (!/\.pdf$/i.test(nome)) throw new Rifiuto("Richiesta non valida.");
      const { count, error } = await admin
        .from("verbali_invii")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .neq("stato", "errore")
        .gt("created_at", new Date(Date.now() - 864e5).toISOString());
      if (error) throw error;
      if ((count ?? 0) >= MAX_AL_GIORNO) throw new Rifiuto(`Hai raggiunto ${MAX_AL_GIORNO} invii in 24 ore: riprova domani.`, 429);
      const nuova = {
        id: chi,
        user_id: user.id,
        cantiere_id: v.cantiere_id,
        tipo,
        verbale_id: id,
        numero: v.numero,
        a,
        cc,
        copia_a: b.copia && !a.includes(io.rispostaA) && !cc.includes(io.rispostaA) ? io.rispostaA : null,
        oggetto,
        testo,
        file: `${user.id}/${v.cantiere_id}/${id}/${chi}.pdf`,
        nome_file: nome,
      };
      const { data, error: e2 } = await admin.from("verbali_invii").insert(nuova).select("*").single();
      if (e2) throw e2;
      riga = data as Invio;
    }

    if (riga.stato !== "inviata") {
      const fallita = async (errore: string) => void (await admin.from("verbali_invii").update({ stato: "errore", errore }).eq("id", riga.id));
      const { data: pdf } = await admin.storage.from(ARCHIVIO).download(riga.file);
      const byte = pdf ? Buffer.from(await pdf.arrayBuffer()) : null;
      if (!byte || byte.subarray(0, 5).toString("latin1") !== "%PDF-") {
        await fallita("PDF non trovato");
        throw new Rifiuto("Il PDF non è arrivato al server: riprova.");
      }
      const logo = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(io.testa.logo ?? "");
      const m: DatiMail = {
        titolo: TIPI[tipo].titolo,
        numero: v.numero,
        data: dataIt(v.data),
        cantiere: c.nome,
        testo: riga.testo,
        nomeFile: riga.nome_file,
        testa: io.testa,
        conLogo: !!logo,
        rispostaA: io.rispostaA,
      };
      const nomeMittente = unaRiga(io.testa.chi || io.testa.n || "SafetyTrader", 70).replace(/["\\<>@,;:]/g, " ").trim();
      let r: Response;
      try {
        r = await fetch(POSTA, {
          method: "POST",
          headers: { Authorization: `Bearer ${chiave()}`, "Content-Type": "application/json", "Idempotency-Key": `verbale-${riga.id}` },
          body: JSON.stringify({
            from: `"${nomeMittente} via SafetyTrader" <${mittente()}>`,
            to: riga.a,
            ...(riga.cc.length ? { cc: riga.cc } : {}),
            ...(riga.copia_a ? { bcc: [riga.copia_a] } : {}),
            reply_to: io.rispostaA,
            subject: riga.oggetto,
            html: mailHtml(m),
            text: mailTesto(m),
            attachments: [
              { filename: riga.nome_file, content: byte.toString("base64"), content_type: "application/pdf" },
              ...(logo ? [{ filename: `logo.${logo[1] === "png" ? "png" : "jpg"}`, content: logo[2], content_type: `image/${logo[1]}`, content_id: "logo" }] : []),
            ],
          }),
          signal: AbortSignal.timeout(40000),
        });
      } catch {
        throw new Rifiuto("Il servizio di posta non ha risposto. Premi di nuovo Invia: non partirà due volte.", 504, false);
      }
      const x = (await r.json().catch(() => ({}))) as { id?: string; name?: string; message?: string };
      if (!r.ok || !x.id) {
        console.error("Posta:", r.status, x.name, x.message);
        // esito incerto o richiesta gemella in corso: si può ripetere con la stessa chiave
        if (r.status >= 500 || r.ok || x.name === "concurrent_idempotent_requests") throw new Rifiuto("Il servizio di posta non ha risposto bene. Premi di nuovo Invia: non partirà due volte.", 502, false);
        await fallita(`${r.status} ${unaRiga(x.name, 60)} ${unaRiga(x.message, 300)}`);
        if (r.status === 429) throw new Rifiuto(/quota/.test(x.name ?? "") ? "È finito il numero di email disponibili per oggi: riprova domani o scarica il PDF." : "Troppi invii insieme: riprova tra un minuto.", 429);
        if (r.status === 401 || r.status === 403) throw new Rifiuto("Il servizio di posta non accetta l'invio: dominio o chiave da controllare.", 502);
        throw new Rifiuto("Il servizio di posta ha rifiutato il messaggio: controlla gli indirizzi.", 502);
      }
      riga.stato = "inviata";
      riga.inviata_at = new Date().toISOString();
      const { error } = await admin.from("verbali_invii").update({ stato: "inviata", servizio_id: x.id, inviata_at: riga.inviata_at }).eq("id", riga.id);
      if (error) console.error("Registro invii:", error.message);
    }

    // il primo invio chiude il verbale: da qui non si riapre più
    const q = new Date(riga.inviata_at ?? Date.now());
    const ora = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", ...o }).format(q);
    const invio = {
      a: [...riga.a, ...riga.cc].join(", "),
      c: "Email inviata da SafetyTrader",
      d: ora({ year: "numeric", month: "2-digit", day: "2-digit" }),
      h: ora({ hour: "2-digit", minute: "2-digit" }),
      m: riga.id,
    };
    for (let k = 0; k < 4; k++) {
      const { data: ora_ } = await admin.from(TIPI[tipo].tabella).select("versione, invio, stato").eq("id", id).maybeSingle();
      if (!ora_ || ora_.stato !== "emesso") break;
      if (ora_.invio) return Response.json({ ok: true, invio: ora_.invio, versione: ora_.versione });
      const { data: fatto } = await admin
        .from(TIPI[tipo].tabella)
        .update({ invio, versione: ora_.versione + 1 })
        .eq("id", id)
        .eq("versione", ora_.versione)
        .select("versione");
      if (fatto?.length) return Response.json({ ok: true, invio, versione: fatto[0].versione });
    }
    console.error("Invio partito ma non registrato sul verbale", id);
    return Response.json({ ok: true, invio: null });
  } catch (e) {
    return risposta(e);
  }
}
