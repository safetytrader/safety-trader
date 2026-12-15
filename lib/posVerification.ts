/**
 * Verifica approfondita del POS (Allegato XV, punto 3.2.1, D.Lgs. 81/2008).
 *
 * La checklist è quella dell'app (CHECKLIST_ITEMS, voci a1–l4) e non viene modificata:
 * per ogni voce si stabilisce se il contenuto è presente e idoneo, presente ma non idoneo, assente
 * o non applicabile. Tre passaggi, come il team di verifica:
 *   1. Tecnico della sicurezza: legge il POS (e il PSC del cantiere) e valuta le voci, a gruppi;
 *   2. Validatore: ricontrolla ogni esito sul testo delle pagine citate;
 *   3. Tecnico ASL: rilegge con l'occhio dell'organo di vigilanza e propone l'esito.
 * L'esito finale si calcola dai rilievi, non da un giudizio d'insieme. Il CSE conferma ogni voce.
 */
import { CHECKLIST_ITEMS } from "@/lib/constants";

export type PdfPage = { page: number; text: string };

export type Esito = "idoneo" | "non_idoneo" | "assente" | "non_applicabile";
export type Gravita = "bloccante" | "da_integrare" | "osservazione";
export type Ruolo = "cse" | "affidataria";

export type Evidenza = { pagina: number | null; estratto: string; riscontrata?: boolean };

export type VoceVerifica = {
  id: string;
  esito: Esito;
  evidenze: Evidenza[];
  motivazione: string;
  rilievo: string | null;
  integrazione: string | null;
  gravita: Gravita | null;
  riferimento: string;
  nota_validatore?: string | null;
  nota_asl?: string | null;
  evidenza_non_riscontrata?: boolean;
};

export type ContestoVerifica = {
  ruolo: Ruolo;
  cantiereNome: string;
  cantiereIndirizzo: string;
  impresaNome: string;
  impresaAttivita: string;
  posFileName: string;
  pscFileName: string | null;
};

export type UsageEntry = {
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  total_tokens: number;
};

// ── Cosa guardare per ogni voce (dal metodo di verifica dell'utente) ─────────────
export const POS_ITEM_GUIDE: Record<string, { guarda: string; difetti: string; keywords: string[] }> = {
  a1: {
    guarda: "Datore di lavoro, ragione sociale, sede legale, uffici di cantiere, recapiti telefonici.",
    difetti: "Dati di un altro cantiere; indirizzo del cantiere sbagliato; recapiti mancanti.",
    keywords: ["datore di lavoro", "sede legale", "ragione sociale", "partita iva", "telefono", "pec", "uffici di cantiere"],
  },
  a2: {
    guarda: "Attività e singole lavorazioni svolte in cantiere dall'impresa e dai lavoratori autonomi subaffidatari, subappalti compresi.",
    difetti: "Lavorazioni diverse da quelle affidate all'impresa; lavoratori autonomi o subappalti non dichiarati.",
    keywords: ["lavorazion", "attivita", "subappalt", "lavoratori autonomi", "fasi di lavoro", "oggetto dei lavori"],
  },
  a3: {
    guarda: "Nominativi degli addetti al primo soccorso, all'antincendio e alla gestione delle emergenze in cantiere; RLS o RLST.",
    difetti: "Nominativi assenti o generici; addetti non presenti in cantiere; RLS/RLST non indicato.",
    keywords: ["primo soccorso", "antincendio", "emergenz", "rls", "rlst", "rappresentante dei lavoratori"],
  },
  a4: {
    guarda: "Nominativo del medico competente, ove previsto.",
    difetti: "Manca il nominativo, oppure manca la motivazione se non previsto.",
    keywords: ["medico competente", "sorveglianza sanitaria"],
  },
  a5: {
    guarda: "Nominativo del RSPP.",
    difetti: "Manca.",
    keywords: ["rspp", "responsabile del servizio di prevenzione", "servizio di prevenzione e protezione"],
  },
  a6: {
    guarda: "Nominativi del direttore tecnico di cantiere e del capocantiere / preposto.",
    difetti: "Mancano, oppure coincidono senza che sia detto.",
    keywords: ["direttore tecnico", "capocantiere", "capo cantiere", "preposto"],
  },
  a7: {
    guarda: "Numero e qualifiche dei lavoratori dipendenti dell'impresa e dei lavoratori autonomi operanti in cantiere per suo conto.",
    difetti: "Elenco assente; numero di lavoratori incoerente con le lavorazioni.",
    keywords: ["elenco del personale", "lavoratori", "qualifica", "mansione", "organico", "numero"],
  },
  b1: {
    guarda: "Specifiche mansioni inerenti la sicurezza svolte in cantiere da ogni figura nominata, preposti compresi.",
    difetti: "Mansioni generiche o copiate dalla norma; preposto non individuato (art. 18, c. 1, lett. b-bis; art. 26, c. 8-bis).",
    keywords: ["mansioni", "compiti", "preposto", "incarichi", "obblighi"],
  },
  c1: {
    guarda: "Descrizione dell'attività di cantiere, delle modalità organizzative e dei turni di lavoro.",
    difetti: "Descrizione generica non riferita a questo cantiere; orari e turni assenti o incompatibili con il PSC.",
    keywords: ["orario", "turni", "modalita organizzative", "organizzazione del cantiere", "descrizione"],
  },
  d1: {
    guarda: "Elenco dei ponteggi, dei ponti su ruote a torre (trabattelli) e delle altre opere provvisionali di notevole importanza.",
    difetti: "Elenco assente se le lavorazioni li richiedono; ponteggio senza rimando al PiMUS.",
    keywords: ["ponteggi", "ponteggio", "trabattell", "ponti su ruote", "opere provvisionali", "pimus"],
  },
  d2: {
    guarda: "Elenco delle macchine e degli impianti utilizzati in cantiere.",
    difetti: "Elenco generico senza matricole; mancano marcatura CE o verifiche periodiche delle attrezzature dell'Allegato VII.",
    keywords: ["macchine", "attrezzature", "impianti", "verifiche periodiche", "matricola", "marcatura ce", "libretto"],
  },
  e1: {
    guarda:
      "Dichiarazione sull'uso di sostanze e miscele pericolose. REGOLA: (1) se il POS dichiara il NON utilizzo di sostanze chimiche pericolose, la voce si chiude: esito \"non_applicabile\", con la pagina della dichiarazione come evidenza; (2) se il POS dichiara l'utilizzo, l'impresa deve trasmettere le schede di sicurezza di ciascuna sostanza: se le schede sono nel documento verifica che corrispondano alle sostanze elencate (esito \"idoneo\" solo se ci sono tutte e sono pertinenti); se non sono nel documento (es. \"conservate presso la sede\", \"disponibili su richiesta\") l'esito è \"non_idoneo\", gravità \"da_integrare\", con l'integrazione: trasmettere le schede di sicurezza delle sostanze dichiarate, elencandole.",
    difetti:
      "Uso dichiarato ma schede non trasmesse (solo conservate in sede); schede non corrispondenti alle sostanze elencate; nessuna dichiarazione né sull'uso né sul non uso (esito \"assente\").",
    keywords: ["sostanze", "schede di sicurezza", "sds", "prodotti chimici", "miscele", "pericolose"],
  },
  f1: {
    guarda: "Esito del rapporto di valutazione del rumore (livelli di esposizione per mansione).",
    difetti: "Manca; riferito a un'altra organizzazione del lavoro; generico senza livelli per mansione.",
    keywords: ["rumore", "lex", "db(a)", "dba", "esposizione al rumore", "valutazione del rumore"],
  },
  f2: {
    guarda: "Esito della valutazione delle vibrazioni (mano-braccio e corpo intero) per mansioni e attrezzature.",
    difetti: "Manca; generica senza valori o senza legame con le attrezzature usate.",
    keywords: ["vibrazion", "mano-braccio", "corpo intero", "hav", "wbv", "m/s"],
  },
  g1: {
    guarda: "Misure preventive e protettive, integrative rispetto a quelle del PSC, adottate per i rischi delle proprie lavorazioni in cantiere.",
    difetti: "Valutazione copiata e generica, senza legame con le lavorazioni reali né con le prescrizioni del PSC.",
    keywords: ["misure preventive", "misure protettive", "integrative", "valutazione dei rischi", "psc", "piano di sicurezza e coordinamento"],
  },
  g2: {
    guarda: "Piano di montaggio, uso e smontaggio dei ponteggi (PiMUS), se l'impresa monta o usa ponteggi.",
    difetti: "Ponteggi previsti ma PiMUS assente o non riferito a questo cantiere.",
    keywords: ["pimus", "piano di montaggio", "montaggio, uso e smontaggio", "ponteggio"],
  },
  h1: {
    guarda: "Procedure complementari e di dettaglio richieste dal PSC.",
    difetti: "Il PSC le chiede e il POS non le contiene, o le richiama soltanto.",
    keywords: ["procedur", "complementari", "di dettaglio", "istruzioni operative", "psc"],
  },
  i1: {
    guarda: "Elenco dei dispositivi di protezione individuale forniti ai lavoratori occupati in cantiere.",
    difetti: "Elenco generico senza legame con i rischi e le mansioni.",
    keywords: ["dpi", "dispositivi di protezione individuale", "consegna dpi"],
  },
  l1: {
    guarda: "Informazione e formazione di base fornite a tutti i lavoratori occupati in cantiere.",
    difetti: "Senza date, durata ed ente formatore; dichiarazione generica senza riscontro.",
    keywords: ["formazione", "informazione", "attestat", "accordo stato", "formazione generale"],
  },
  l2: {
    guarda: "Formazione di dirigenti e preposti.",
    difetti: "Preposti senza formazione documentata o senza aggiornamento.",
    keywords: ["preposto", "preposti", "dirigent", "formazione"],
  },
  l3: {
    guarda: "Formazione e addestramento per i rischi specifici e per i DPI di III categoria (lavori in quota, PLE, gru, spazi confinati, macchine movimento terra, ecc.).",
    difetti: "Formazione specifica mancante per le attrezzature e i rischi effettivamente presenti; addestramento DPI anticaduta non documentato.",
    keywords: ["formazione specifica", "addestramento", "terza categoria", "iii categoria", "ple", "gru", "spazi confinati", "quota", "anticaduta", "movimento terra"],
  },
  l4: {
    guarda: "Attestati di formazione degli addetti al primo soccorso e all'antincendio.",
    difetti: "Attestati non indicati o non coerenti con i nominativi della voce a3.",
    keywords: ["primo soccorso", "antincendio", "attestat", "addetti"],
  },
};

/** Gruppi di voci valutati insieme dal Tecnico (una chiamata per gruppo). */
export const POS_GROUPS: { id: string; label: string; ids: string[]; usaPsc: boolean }[] = [
  { id: "a", label: "Dati dell'impresa e figure (lett. a)", ids: ["a1", "a2", "a3", "a4", "a5", "a6", "a7"], usaPsc: false },
  { id: "bc", label: "Mansioni e organizzazione del cantiere (lett. b, c)", ids: ["b1", "c1"], usaPsc: true },
  { id: "d", label: "Opere provvisionali, macchine e impianti (lett. d)", ids: ["d1", "d2"], usaPsc: false },
  { id: "efi", label: "Sostanze, rumore, vibrazioni e DPI (lett. e, f, i)", ids: ["e1", "f1", "f2", "i1"], usaPsc: false },
  { id: "gh", label: "Misure integrative e procedure richieste dal PSC (lett. g, h)", ids: ["g1", "h1"], usaPsc: true },
];

/**
 * Voci della checklist che NON si verificano sul POS perché riguardano documenti a parte:
 * - formazione (lett. l): attestati, controllati nella scheda Maestranze;
 * - PiMUS (g2): documento autonomo, non legato al POS.
 */
export const POS_EXCLUDED_IDS = ["g2", "l1", "l2", "l3", "l4"];
export const POS_VERIFIED_IDS = POS_GROUPS.flatMap(g => g.ids);

const ITEM_BY_ID = Object.fromEntries(CHECKLIST_ITEMS.map(i => [i.id, i]));
const VALID_ESITI: Esito[] = ["idoneo", "non_idoneo", "assente", "non_applicabile"];
const VALID_GRAVITA: Gravita[] = ["bloccante", "da_integrare", "osservazione"];

// ── Limiti di testo ────────────────────────────────────────────────────────────
export const MAX_POS_CHARS = 380_000; // ~100 pagine dense
// Estratto del PSC: le pagine più pertinenti fino a ~50.000 caratteri (~13k token)
const MAX_PSC_CHARS = 50_000;
const MAX_CITED_CHARS = 90_000;

// ── Testo ─────────────────────────────────────────────────────────────────────
export function normalizeForMatch(value: string) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function cleanPages(pages: unknown): PdfPage[] {
  if (!Array.isArray(pages)) return [];
  return pages
    .map(p => {
      const rec = (p || {}) as Record<string, unknown>;
      return { page: Number(rec.page), text: String(rec.text ?? "").replace(/\s+/g, " ").trim() };
    })
    .filter(p => Number.isFinite(p.page) && p.page > 0 && p.text.length > 0)
    .sort((a, b) => a.page - b.page);
}

export function pagesToText(pages: PdfPage[], maxChars: number) {
  let out = "";
  let truncatedAt: number | null = null;
  for (const p of pages) {
    const block = `\n--- PAGINA ${p.page} ---\n${p.text}\n`;
    if (out.length + block.length > maxChars) {
      truncatedAt = p.page;
      break;
    }
    out += block;
  }
  return { text: out, truncatedAt };
}

function scorePage(text: string, keywords: string[]) {
  const t = normalizeForMatch(text);
  let score = 0;
  for (const k of keywords) {
    const nk = normalizeForMatch(k);
    if (!nk) continue;
    let idx = t.indexOf(nk);
    while (idx !== -1) {
      score += 1;
      idx = t.indexOf(nk, idx + nk.length);
    }
  }
  return score;
}

/** PSC: intero se entra nel limite, altrimenti le pagine più pertinenti (in ordine di pagina). */
export function selectPscText(pscPages: PdfPage[], contesto: ContestoVerifica) {
  if (!pscPages.length) return { text: "", parziale: false };
  const full = pagesToText(pscPages, MAX_PSC_CHARS);
  if (full.truncatedAt == null) return { text: full.text, parziale: false };

  const keywords = [
    "pos", "piano operativo", "procedur", "imprese esecutrici", "prescrizion", "interferenz",
    "cronoprogramma", "fasi", "uso comune", "emergenz", "layout", "viabilita",
    ...String(contesto.impresaAttivita || "").split(/[,;/]+|\s+e\s+/).map(s => s.trim()).filter(s => s.length > 3),
    contesto.impresaNome,
  ].filter(Boolean);

  const ranked = pscPages
    .map(p => ({ p, s: scorePage(p.text, keywords) }))
    .sort((a, b) => b.s - a.s);
  const chosen: PdfPage[] = [];
  let size = 0;
  for (const { p } of ranked) {
    const len = p.text.length + 30;
    if (size + len > MAX_PSC_CHARS) continue;
    chosen.push(p);
    size += len;
  }
  chosen.sort((a, b) => a.page - b.page);
  return { text: pagesToText(chosen, MAX_PSC_CHARS).text, parziale: true };
}

// ── Chiamata al modello ───────────────────────────────────────────────────────
/** Modello della verifica POS: Claude Sonnet 5.5 se c'è la chiave Anthropic, altrimenti OpenAI. */
export function resolveModel() {
  if (process.env.POS_VERIFY_MODEL) return process.env.POS_VERIFY_MODEL;
  if (process.env.ANTHROPIC_API_KEY) return "claude-sonnet-5-5";
  return process.env.OPENAI_MODEL || "gpt-4.1-mini";
}

/** Motori selezionabili per la verifica del POS (le altre analisi usano sempre GPT). */
export const POS_ENGINES = [
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 — approfondita", costo: "circa 0,70 € per POS di 70 pagine" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini — rapida ed economica", costo: "circa 0,14 € per POS di 70 pagine" },
] as const;
export type PosEngine = (typeof POS_ENGINES)[number]["id"];
export function isPosEngine(v: unknown): v is PosEngine {
  return POS_ENGINES.some(e => e.id === v);
}

/** Testo per il modello: "cacheable" è il prefisso identico tra le chiamate (contesto + POS). */
export type PromptParts = {
  cacheable?: string;
  /** Secondo prefisso in cache (il PSC): uguale per i gruppi che lo usano */
  cacheablePsc?: string;
  text: string;
};

async function fetchWithTimeout(url: string, init: RequestInit, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("Analisi AI troppo lunga: riprova o riduci il documento.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callClaudeJson(
  model: string,
  systemText: string,
  prompt: PromptParts,
  maxOutputTokens: number,
  usage: UsageEntry[]
): Promise<Record<string, unknown>> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Chiave Anthropic non configurata.");

  const content: Record<string, unknown>[] = [];
  if (prompt.cacheable) {
    // Il prefisso (istruzioni di sistema + contesto + POS) è uguale per tutti i gruppi di voci:
    // la prima chiamata lo scrive in cache, le successive lo leggono a un ventesimo del prezzo.
    content.push({ type: "text", text: prompt.cacheable, cache_control: { type: "ephemeral" } });
  }
  if (prompt.cacheablePsc) {
    // Il PSC è uguale per i gruppi b-c e g-h: il secondo lo legge dalla cache
    content.push({ type: "text", text: prompt.cacheablePsc, cache_control: { type: "ephemeral" } });
  }
  content.push({ type: "text", text: prompt.text });

  const response = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: Math.max(maxOutputTokens, 8000),
        system: [{ type: "text", text: systemText }],
        messages: [{ role: "user", content }],
      }),
    },
    240_000
  );

  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    const errObj = data.error as { message?: string; type?: string } | undefined;
    const msg = errObj?.message || "Errore Anthropic";
    if (response.status === 429 || errObj?.type === "rate_limit_error") {
      throw new Error("Limite di richieste Anthropic raggiunto: riprova tra un minuto.");
    }
    if (response.status === 529 || errObj?.type === "overloaded_error") {
      throw new Error("Servizio Anthropic momentaneamente sovraccarico: riprova tra poco.");
    }
    throw new Error(msg);
  }

  const u = (data.usage || {}) as Record<string, number>;
  const input = Number(u.input_tokens || 0);
  const output = Number(u.output_tokens || 0);
  const cacheRead = Number(u.cache_read_input_tokens || 0);
  const cacheWrite = Number(u.cache_creation_input_tokens || 0);
  usage.push({
    model,
    input_tokens: input,
    output_tokens: output,
    cache_read_tokens: cacheRead,
    cache_write_tokens: cacheWrite,
    total_tokens: input + output + cacheRead + cacheWrite,
  });

  const blocks = Array.isArray(data.content) ? (data.content as Record<string, unknown>[]) : [];
  const text = blocks.filter(b => b.type === "text").map(b => String(b.text || "")).join("");
  if (data.stop_reason === "max_tokens") {
    throw new Error("Risposta AI troncata: troppe voci in un solo passaggio.");
  }
  return parseJsonLoose(text);
}

function extractOutputText(data: Record<string, unknown>): string {
  if (typeof data.output_text === "string" && data.output_text) return data.output_text;
  const output = Array.isArray(data.output) ? data.output : [];
  const parts: string[] = [];
  for (const item of output) {
    const content = Array.isArray((item as Record<string, unknown>)?.content)
      ? ((item as Record<string, unknown>).content as Record<string, unknown>[])
      : [];
    for (const c of content) {
      if (typeof c?.text === "string") parts.push(c.text);
    }
  }
  return parts.join("");
}

export function parseJsonLoose(text: string): Record<string, unknown> {
  const s = String(text || "").replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(s);
  } catch {
    const start = s.indexOf("{");
    const end = s.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1));
    throw new Error("Risposta AI non in formato JSON.");
  }
}

export async function callModelJson(
  systemText: string,
  prompt: PromptParts | string,
  maxOutputTokens: number,
  usage: UsageEntry[],
  modelOverride?: string
): Promise<Record<string, unknown>> {
  const parts: PromptParts = typeof prompt === "string" ? { text: prompt } : prompt;
  const model = modelOverride || resolveModel();
  if (/^claude/i.test(model)) {
    return callClaudeJson(model, systemText, parts, maxOutputTokens, usage);
  }
  // OpenAI: il prefisso uguale viene messo in cache in automatico, basta che venga per primo
  const userText = [parts.cacheable, parts.cacheablePsc, parts.text].filter(Boolean).join("\n\n");
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Chiave OpenAI non configurata.");
  const isReasoning = /^(gpt-5|o\d)/i.test(model);

  const body: Record<string, unknown> = {
    model,
    max_output_tokens: isReasoning ? Math.max(maxOutputTokens * 3, 12000) : maxOutputTokens,
    input: [
      { role: "system", content: [{ type: "input_text", text: systemText }] },
      { role: "user", content: [{ type: "input_text", text: userText }] },
    ],
    text: { format: { type: "json_object" } },
  };
  if (isReasoning) body.reasoning = { effort: "medium" };
  else body.temperature = 0.1;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 240_000);
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("Analisi AI troppo lunga: riprova o riduci il documento.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(errObj?.message || "Errore OpenAI");
  }

  const u = (data.usage || {}) as Record<string, unknown>;
  const details = (u.input_tokens_details || {}) as Record<string, number>;
  const cached = Number(details.cached_tokens || 0);
  usage.push({
    model,
    input_tokens: Math.max(0, Number(u.input_tokens || 0) - cached),
    output_tokens: Number(u.output_tokens || 0),
    cache_read_tokens: cached,
    total_tokens: Number(u.total_tokens || 0),
  });

  return parseJsonLoose(extractOutputText(data));
}

// ── Normalizzazione delle risposte ─────────────────────────────────────────────
function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s && s.toLowerCase() !== "null" ? s : null;
}

function normEsito(v: unknown): Esito | null {
  const s = normalizeForMatch(String(v ?? "")).replace(/\s+/g, "_");
  if (s === "non_applicabile" || s === "na" || s === "n_a") return "non_applicabile";
  if (s === "non_idoneo" || s === "carente" || s === "presente_non_idoneo") return "non_idoneo";
  if (s === "assente" || s === "manca" || s === "mancante") return "assente";
  if (s === "idoneo" || s === "conforme" || s === "presente_idoneo") return "idoneo";
  return VALID_ESITI.includes(s as Esito) ? (s as Esito) : null;
}

function normGravita(v: unknown): Gravita | null {
  const s = normalizeForMatch(String(v ?? "")).replace(/\s+/g, "_");
  return VALID_GRAVITA.includes(s as Gravita) ? (s as Gravita) : null;
}

export function riferimentoDefault(id: string) {
  const lettera = ITEM_BY_ID[id]?.lettera || id.charAt(0);
  return `All. XV, punto 3.2.1, lett. ${lettera})`;
}

function normEvidenze(v: unknown): Evidenza[] {
  if (!Array.isArray(v)) return [];
  return v
    .map(e => {
      const rec = (e || {}) as Record<string, unknown>;
      const pagina = Number(rec.pagina ?? rec.page);
      return {
        pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : null,
        estratto: String(rec.estratto ?? rec.excerpt ?? "").trim().slice(0, 400),
      };
    })
    .filter(e => e.estratto.length >= 8)
    .slice(0, 4);
}

export function normalizeVoce(raw: unknown, id: string): VoceVerifica {
  const rec = (raw || {}) as Record<string, unknown>;
  const esito = normEsito(rec.esito) || "assente";
  const problematica = esito === "non_idoneo" || esito === "assente";
  let gravita = problematica ? normGravita(rec.gravita) : null;
  if (problematica && !gravita) gravita = "da_integrare";
  return {
    id,
    esito,
    evidenze: normEvidenze(rec.evidenze),
    motivazione: str(rec.motivazione) || "",
    rilievo: problematica ? str(rec.rilievo) : null,
    integrazione: problematica ? str(rec.integrazione) : null,
    gravita,
    riferimento: str(rec.riferimento) || riferimentoDefault(id),
  };
}

// ── Controllo deterministico delle evidenze ─────────────────────────────────────
/** Ogni estratto deve trovarsi davvero nel POS: se la pagina è sbagliata la corregge, se non c'è lo segnala. */
type NormPage = { page: number; norm: string; compact: string; words: Set<string> };

/**
 * L'estratto si considera presente se compare nel testo della pagina, anche con spaziature diverse
 * (i PDF spezzano parole e celle di tabella), oppure se quasi tutte le sue parole sono nella pagina
 * e almeno quattro parole consecutive compaiono di seguito. Un estratto inventato non passa.
 */
export function evidenceFound(estratto: string, page: NormPage) {
  const n = normalizeForMatch(estratto);
  if (!n) return false;
  if (page.norm.includes(n)) return true;
  const compact = n.replace(/ /g, "");
  if (compact.length >= 15 && page.compact.includes(compact)) return true;
  const all = n.split(" ").filter(Boolean);
  const significant = all.filter(w => w.length >= 3);
  if (significant.length < 4) return false;
  const present = significant.filter(w => page.words.has(w)).length / significant.length;
  if (present < 0.85) return false;
  for (let i = 0; i + 4 <= all.length; i += 1) {
    const shingle = all.slice(i, i + 4).join("");
    if (shingle.length >= 12 && page.compact.includes(shingle)) return true;
  }
  return false;
}

export function verifyEvidence(voci: VoceVerifica[], posPages: PdfPage[]) {
  const normPages: NormPage[] = posPages.map(p => {
    const norm = normalizeForMatch(p.text);
    return { page: p.page, norm, compact: norm.replace(/ /g, ""), words: new Set(norm.split(" ")) };
  });

  for (const v of voci) {
    for (const e of v.evidenze) {
      const cited = normPages.find(p => p.page === e.pagina);
      if (cited && evidenceFound(e.estratto, cited)) {
        e.riscontrata = true;
        continue;
      }
      const other = normPages.find(p => evidenceFound(e.estratto, p));
      if (other) {
        e.pagina = other.page;
        e.riscontrata = true;
      } else {
        e.riscontrata = false;
      }
    }
    const servono = v.esito === "idoneo" || v.esito === "non_idoneo";
    v.evidenza_non_riscontrata = servono && !v.evidenze.some(e => e.riscontrata);
  }
  return voci;
}

// ── Prompt ─────────────────────────────────────────────────────────────────────
function contestoText(c: ContestoVerifica) {
  const ruolo =
    c.ruolo === "cse"
      ? "Coordinatore per l'esecuzione (verifica di idoneità del POS, art. 92, c. 1, lett. b)"
      : "Impresa affidataria (verifica di congruenza del POS, art. 97, c. 3, lett. b)";
  const oggi = new Date().toLocaleDateString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric" });
  return [
    `Data della verifica: ${oggi}. Le date anteriori o uguali a oggi non sono "future".`,
    `Verificatore: ${ruolo}.`,
    `Cantiere: ${c.cantiereNome || "n.d."}${c.cantiereIndirizzo ? ` — ${c.cantiereIndirizzo}` : ""}.`,
    `Impresa esecutrice del POS: ${c.impresaNome || "n.d."}${c.impresaAttivita ? ` — lavorazioni affidate: ${c.impresaAttivita}` : ""}.`,
    `POS: ${c.posFileName || "n.d."}. PSC del cantiere: ${c.pscFileName || "non caricato"}.`,
  ].join("\n");
}

function vociText(ids: string[]) {
  return ids
    .map(id => {
      const item = ITEM_BY_ID[id];
      const g = POS_ITEM_GUIDE[id];
      return `- ${id} [lett. ${item?.lettera}${item?.required ? "" : ", voce facoltativa"}] ${item?.label}
  Cosa guardare: ${g?.guarda}
  Difetti tipici: ${g?.difetti}`;
    })
    .join("\n");
}

export const SYSTEM_TECNICO = `Sei il Tecnico della sicurezza di un team che verifica il Piano Operativo di Sicurezza (POS) di un'impresa esecutrice in un cantiere temporaneo o mobile (D.Lgs. 81/2008, Allegato XV, punto 3.2.1).
Valuti SOLO le voci di checklist indicate, senza aggiungerne o modificarle.
Gli attestati di formazione e il PiMUS sono documenti separati dal POS e non fanno parte di questa verifica.

Per ogni voce scegli un esito:
- "idoneo": il contenuto c'è ed è specifico per questo cantiere e per queste lavorazioni.
- "non_idoneo": il contenuto c'è ma è generico, incompleto, sbagliato, riferito a un altro cantiere, oppure rimanda a un allegato che non è nel documento.
- "assente": il contenuto non c'è.
- "non_applicabile": la voce non riguarda le lavorazioni di questa impresa (es. nessun ponteggio previsto). Motivalo e, se il POS lo dichiara esplicitamente, cita la pagina.
Se per una voce "Cosa guardare" contiene una REGOLA, applicala alla lettera.

Regole:
- Leggi tutto il testo fornito prima di valutare: un contenuto può stare in un capitolo diverso da quello atteso.
- Ogni esito "idoneo" o "non_idoneo" deve avere almeno un'evidenza: numero di pagina (dai marcatori "--- PAGINA n ---") e un estratto COPIATO ALLA LETTERA dal testo, 20-250 caratteri. Non parafrasare l'estratto.
- Non inventare pagine, nomi, date o contenuti. Se non trovi il contenuto, l'esito è "assente".
- "idoneo" solo se il contenuto è davvero specifico; una dichiarazione di principio non basta.
- Per "non_idoneo" e "assente" scrivi il rilievo (cosa manca o è sbagliato e dove), l'integrazione richiesta all'impresa (un'azione chiara) e la gravità:
  "bloccante" = manca un contenuto minimo obbligatorio, o il POS contrasta con il PSC su un rischio significativo (quota, scavi, spazi confinati, mezzi in movimento, interferenze, emergenze);
  "da_integrare" = il contenuto va completato o corretto ma l'impostazione regge;
  "osservazione" = miglioria o buona prassi, non obbligo.
- Riferimento: usa "All. XV, punto 3.2.1, lett. x)" e, se pertinente, il paragrafo del PSC. Non citare altri articoli o sentenze.
- Scrivi in italiano, in modo asciutto e professionale.

Rispondi SOLO con JSON:
{"voci":[{"id":"a1","esito":"idoneo|non_idoneo|assente|non_applicabile","evidenze":[{"pagina":3,"estratto":"..."}],"motivazione":"perché questo esito, 1-2 frasi","rilievo":"... o null","integrazione":"... o null","gravita":"bloccante|da_integrare|osservazione|null","riferimento":"All. XV, punto 3.2.1, lett. a)"}]}`;

export function buildTecnicoPrompt(params: {
  ids: string[];
  contesto: ContestoVerifica;
  posText: string;
  posTroncatoDaPagina: number | null;
  pscText: string;
  pscParziale: boolean;
  usaPsc?: boolean;
}) {
  const { ids, contesto, posText, posTroncatoDaPagina, pscText, pscParziale, usaPsc = true } = params;
  const psc = pscText
    ? `PSC DEL CANTIERE${pscParziale ? " (estratto delle pagine più pertinenti)" : ""}:\n===\n${pscText}\n===`
    : "";
  const pscMancante = pscText || !usaPsc
    ? ""
    : "PSC DEL CANTIERE: non disponibile. Per le voci che richiedono il confronto con il PSC valuta ciò che risulta dal solo POS e scrivi nella motivazione che il confronto con il PSC non è stato possibile.\n\n";
  const tronco = posTroncatoDaPagina
    ? `\nATTENZIONE: il testo del POS è stato troncato a partire da pagina ${posTroncatoDaPagina}; segnalalo nella motivazione delle voci per cui conta.`
    : "";
  return {
    cacheable: `${contestoText(contesto)}

TESTO DEL POS:${tronco}
===
${posText}
===`,
    ...(psc ? { cacheablePsc: psc } : {}),
    text: `${pscMancante}VOCI DA VALUTARE:
${vociText(ids)}

Valuta ora tutte e sole le voci ${ids.join(", ")}.${
      ids.includes("a5")
        ? `

Nello stesso JSON aggiungi anche "figure" con i nominativi indicati nel POS (null se assenti), copiati come scritti, con la pagina:
"figure": {"datore_lavoro": {"nome": "...", "pagina": 3}, "rspp": {...}, "medico_competente": {...}, "rls": {...}}
Per RLS, se il POS indica il RLST territoriale, metti il nome e aggiungi "(RLST)".`
        : ""
    }`,
  };
}

export const SYSTEM_VALIDATORE = `Sei il Validatore del team di verifica del POS. Ricontrolli gli esiti del Tecnico della sicurezza come un revisore che non si fida.
Per ogni voce controlla:
- È vero? Rileggi le pagine citate: l'evidenza dimostra davvero l'esito? Per le voci "assente" guarda le pagine candidate: se il contenuto c'è, correggi.
- È dovuto? Un'osservazione presentata come obbligo va riclassificata come "osservazione".
- La gravità è proporzionata?
- Un "idoneo" che a una lettura attenta è generico va corretto in "non_idoneo".
- Le voci segnate con "EVIDENZA NON RISCONTRATA" hanno un estratto che non si trova nel testo: verifica e correggi esito ed evidenza.
Non inventare rilievi: se la voce è corretta, confermala.
Per le voci che correggi, le nuove evidenze devono essere estratti copiati alla lettera dal testo.

Rispondi SOLO con JSON:
{"voci":[{"id":"a1","esito":"...","gravita":"...|null","evidenze":[{"pagina":3,"estratto":"..."}],"rilievo":"...|null","integrazione":"...|null","nota_validatore":"cosa hai cambiato e perché"}]}
Nell'array "voci" metti SOLO le voci che correggi: quelle non elencate si intendono confermate.`;

export function buildValidatorePrompt(params: {
  contesto: ContestoVerifica;
  voci: VoceVerifica[];
  citedText: string;
  candidateText: string;
}) {
  const { contesto, voci, citedText, candidateText } = params;
  const elenco = voci
    .map(v => {
      const item = ITEM_BY_ID[v.id];
      const ev = v.evidenze.map(e => `p. ${e.pagina ?? "?"}: «${e.estratto}»`).join(" | ") || "nessuna";
      return `- ${v.id} [${item?.label}] → ${v.esito.toUpperCase()}${v.gravita ? ` (${v.gravita})` : ""}${v.evidenza_non_riscontrata ? " — EVIDENZA NON RISCONTRATA" : ""}
  Evidenze: ${ev}
  Motivazione: ${v.motivazione}
  Rilievo: ${v.rilievo || "—"}`;
    })
    .join("\n");
  return `${contestoText(contesto)}

ESITI DEL TECNICO:
${elenco}

PAGINE CITATE DEL POS:
===
${citedText || "(nessuna)"}
===

PAGINE CANDIDATE PER LE VOCI "ASSENTE" O SENZA EVIDENZA:
===
${candidateText || "(nessuna)"}
===`;
}

export const SYSTEM_ASL = `Sei il Tecnico della prevenzione dell'ASL (SPreSAL, ufficiale di polizia giudiziaria) nel team di verifica del POS.
Rileggi gli esiti già corretti dal Validatore con l'occhio dell'organo di vigilanza:
- Il POS è un documento di questo cantiere o uno standard aziendale con il frontespizio cambiato? Cerca nomi di altri cantieri, indirizzi o committenti diversi, date incoerenti, mancanza di data, revisione o firma del datore di lavoro.
  Attenzione: il titolo dell'opera o dell'impianto (es. "Impianto di riciclo…") e l'indirizzo del cantiere (via, località) possono comparire in forme diverse nello stesso documento senza essere un'incoerenza. Segnala solo riferimenti a un cantiere, un committente o un'opera DIVERSI.
  Errori di impaginazione (es. "Errore. Il segnalibro non è definito") sono al più un'osservazione, non rendono il documento non idoneo.
- Gli attestati di formazione dei lavoratori e il PiMUS sono documenti separati dal POS e si controllano a parte: la loro assenza nel POS non è un rilievo né un'osservazione sul POS.
- Schede di sicurezza: se il POS dichiara l'uso di sostanze pericolose, le schede vanno trasmesse; "conservate presso la sede" non basta. Se dichiara il non uso, la voce è chiusa.
- Non declassare una voce per problemi che riguardano altre voci: ogni rilievo va sulla voce a cui si riferisce, le questioni sull'intero documento vanno nelle osservazioni generali.
- Le lavorazioni a rischio più alto (quota, scavi, demolizioni, spazi confinati, amianto, mezzi in movimento, interferenze) hanno procedure eseguibili o solo dichiarazioni di principio?
- Entrando in cantiere con questo POS, cosa contesteresti? Se una voce "idoneo" non reggerebbe in ispezione, correggila.
Correggi solo dove serve, motivando. Non citare articoli sanzionatori, sentenze o circolari.
Le osservazioni generali NON sono voci di checklist: riguardano il documento nel suo insieme.

Rispondi SOLO con JSON:
{"voci":[{"id":"g1","esito":"...","gravita":"...|null","evidenze":[{"pagina":12,"estratto":"..."}],"rilievo":"...|null","integrazione":"...|null","nota_asl":"..."}],"osservazioni_generali":["..."],"sintesi":"2-3 frasi sullo stato del POS"}
Nell'array "voci" metti SOLO le voci che modifichi.
Per cambiare l'esito di una voce DEVI riportare in "evidenze" almeno un estratto copiato alla lettera dal POS, che riguardi QUELLA voce: senza evidenza la modifica non viene applicata.`;

export function buildAslPrompt(params: {
  contesto: ContestoVerifica;
  voci: VoceVerifica[];
  frontespizio: string;
  citedText: string;
}) {
  const { contesto, voci, frontespizio, citedText } = params;
  const elenco = voci
    .map(v => {
      const item = ITEM_BY_ID[v.id];
      const ev = v.evidenze.map(e => `p. ${e.pagina ?? "?"}: «${e.estratto}»`).join(" | ") || "nessuna";
      return `- ${v.id} [${item?.label}] → ${v.esito.toUpperCase()}${v.gravita ? ` (${v.gravita})` : ""}
  Evidenze: ${ev}
  Motivazione: ${v.motivazione}${v.rilievo ? `\n  Rilievo: ${v.rilievo}` : ""}${v.nota_validatore ? `\n  Validatore: ${v.nota_validatore}` : ""}`;
    })
    .join("\n");
  return `${contestoText(contesto)}

ESITI DOPO IL VALIDATORE:
${elenco}

PRIME PAGINE DEL POS (frontespizio, dati generali):
===
${frontespizio}
===

PAGINE CITATE:
===
${citedText}
===`;
}

// ── Pagine citate e candidate ──────────────────────────────────────────────────
export function citedPagesText(voci: VoceVerifica[], posPages: PdfPage[], maxChars = MAX_CITED_CHARS) {
  const wanted = new Set<number>();
  for (const v of voci) for (const e of v.evidenze) if (e.pagina) wanted.add(e.pagina);
  const pages = posPages.filter(p => wanted.has(p.page));
  return pagesToText(pages, maxChars).text;
}

export function candidatePagesText(voci: VoceVerifica[], posPages: PdfPage[], maxChars = 60_000) {
  const targets = voci.filter(v => v.esito === "assente" || v.evidenza_non_riscontrata);
  const chosen = new Map<number, PdfPage>();
  const perVoce = Math.max(2, Math.floor(6 / Math.max(1, targets.length)) + 1);
  for (const v of targets) {
    const kw = POS_ITEM_GUIDE[v.id]?.keywords || [];
    posPages
      .map(p => ({ p, s: scorePage(p.text, kw) }))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, perVoce)
      .forEach(x => chosen.set(x.p.page, x.p));
  }
  const pages = [...chosen.values()].sort((a, b) => a.page - b.page);
  return pagesToText(pages, maxChars).text;
}

// ── Fusione delle correzioni ───────────────────────────────────────────────────
export function applyCorrections(
  voci: VoceVerifica[],
  correzioni: unknown,
  campoNota: "nota_validatore" | "nota_asl"
) {
  const list = Array.isArray(correzioni) ? correzioni : [];
  const byId = new Map(voci.map(v => [v.id, v]));
  for (const raw of list) {
    const rec = (raw || {}) as Record<string, unknown>;
    const id = String(rec.id || "").trim();
    const v = byId.get(id);
    if (!v) continue;
    const nuovoEsito = normEsito(rec.esito);
    if (nuovoEsito) v.esito = nuovoEsito;
    const problematica = v.esito === "non_idoneo" || v.esito === "assente";
    if (problematica) {
      v.gravita = normGravita(rec.gravita) || v.gravita || "da_integrare";
      v.rilievo = str(rec.rilievo) ?? v.rilievo;
      v.integrazione = str(rec.integrazione) ?? v.integrazione;
    } else {
      v.gravita = null;
      v.rilievo = null;
      v.integrazione = null;
    }
    const nuoveEv = normEvidenze(rec.evidenze);
    if (nuoveEv.length) v.evidenze = nuoveEv;
    const nota = str(rec[campoNota]);
    if (nota) v[campoNota] = nota;
  }
  return voci;
}

// ── Esito ──────────────────────────────────────────────────────────────────────
export type EsitoFinale = "idoneo" | "idoneo_con_prescrizioni" | "non_idoneo";

/** L'esito discende dai rilievi: un bloccante → non idoneo; altri rilievi → con prescrizioni. */
export function computeEsito(voci: VoceVerifica[]): EsitoFinale {
  const problemi = voci.filter(v => v.esito === "non_idoneo" || v.esito === "assente");
  if (problemi.some(v => v.gravita === "bloccante")) return "non_idoneo";
  if (problemi.some(v => v.gravita === "da_integrare")) return "idoneo_con_prescrizioni";
  return "idoneo";
}

export function esitoLabel(esito: EsitoFinale | string | null | undefined, ruolo: Ruolo) {
  if (ruolo === "affidataria") {
    if (esito === "idoneo") return "POS congruo";
    if (esito === "idoneo_con_prescrizioni") return "POS congruo con integrazioni";
    if (esito === "non_idoneo") return "POS non congruo";
  } else {
    if (esito === "idoneo") return "POS idoneo";
    if (esito === "idoneo_con_prescrizioni") return "POS idoneo con prescrizioni";
    if (esito === "non_idoneo") return "POS non idoneo";
  }
  return "—";
}

/** Valore checklist dell'app per l'esito di una voce. */
export function esitoToCheck(esito: Esito): "si" | "no" | "n.a." {
  if (esito === "idoneo") return "si";
  if (esito === "non_applicabile") return "n.a.";
  return "no";
}
