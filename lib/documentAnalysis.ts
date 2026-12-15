// @ts-nocheck
import { ALLEGATI_CONFIG, CHECKLIST_ITEMS, FORMATION_SCADENZA } from "@/lib/constants";
import {
  deduplicateWorkers,
  isFormationLikeQualifica,
  nameSimilarity,
  normalizeCodiceFiscale,
  normalizeWorkerName,
} from "@/lib/utils";
import { findExistingWorkerForHealthCertificate } from "@/lib/workerHealthMatch";

/** Chiavi allegati nel DB app (testo completo) */
/** Nomine che spuntano un allegato dell'impresa */
const NOMINA_ALLEGATI = {
  NOMINA_MEDICO_COMPETENTE: "Nomina medico competente",
  NOMINA_RSPP: "Nomina RSPP e formazione",
  NOMINA_RLS: "Nomina RLS e formazione",
  NOMINA_ANTINCENDIO: "Nomina addetti Antincendio",
  NOMINA_PRIMO_SOCCORSO: "Nomina addetti Primo Soccorso",
};

export const ALLEGATI_KEY_MAP = {
  durc: "D.U.R.C.",
  visura: "Visura Camerale (CC.I.AA.)",
  pos: null,
};

/** Checklist non aggiornata automaticamente da documento POS */
export const POS_CHECKLIST_EXCLUDED_IDS = ["g2", "l1", "l2", "l3", "l4"];

const CHECKLIST_ID_SET = new Set(CHECKLIST_ITEMS.map(item => item.id));

const MIN_CHECKLIST_EXCERPT_LENGTH = 12;

function safeLower(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim();
}

export const POS_CHECKLIST_MIN_CONFIDENCE = 0.65;

export const POS_LOW_CONFIDENCE_WARNING =
  "Documento riconosciuto come POS con bassa confidenza: aggiornamenti non applicati automaticamente.";

export const POS_VERIFY_HINT =
  "POS riconosciuto: la checklist non viene compilata in automatico. Avvia la «Verifica approfondita POS» dalla scheda Checklist.";

/**
 * Il caricamento di un POS registra solo l'allegato.
 * Le voci della checklist si valutano con la verifica approfondita (lettura completa + revisione del CSE):
 * prima venivano segnate "si" senza leggere il contenuto.
 */
function applyPosChecklistMapping(updates, confidence = 0) {
  const warnings = [];
  if (confidence < POS_CHECKLIST_MIN_CONFIDENCE) {
    warnings.push(POS_LOW_CONFIDENCE_WARNING);
    return warnings;
  }

  warnings.push(POS_VERIFY_HINT);
  return warnings;
}

export const AI_STATUS = {
  DA_ANALIZZARE: "da_analizzare",
  IN_CORSO: "analisi_in_corso",
  ANALIZZATO: "analizzato",
  ERRORE: "errore_analisi",
};

export const AI_STATUS_LABELS = {
  [AI_STATUS.DA_ANALIZZARE]: "Da analizzare",
  [AI_STATUS.IN_CORSO]: "Analisi in corso",
  [AI_STATUS.ANALIZZATO]: "Analizzato",
  [AI_STATUS.ERRORE]: "Errore analisi",
  caricato: "Da analizzare",
};

export function aiStatusLabel(stato) {
  const key = safeLower(stato);
  return AI_STATUS_LABELS[key] || AI_STATUS_LABELS[AI_STATUS.DA_ANALIZZARE];
}

export function normalizeAiStatus(stato) {
  const key = safeLower(stato);
  if (key === "pending" || key === "caricato" || !key) return AI_STATUS.DA_ANALIZZARE;
  if (key === "analisi_in_corso" || key === "in_corso") return AI_STATUS.IN_CORSO;
  if (key === "analizzato") return AI_STATUS.ANALIZZATO;
  if (key === "errore" || key === "errore_analisi") return AI_STATUS.ERRORE;
  return key;
}

export function isFieldEmpty(value) {
  if (value == null) return true;
  if (typeof value === "boolean") return value === false;
  if (typeof value === "string") {
    const t = value.trim();
    return t === "" || t === "—";
  }
  return false;
}

export function isChecklistEmpty(value) {
  if (value == null) return true;
  const t = String(value).trim().toLowerCase();
  return t === "" || t === "n.a." || t === "na" || t === "n/a";
}

export const IMPRESA_MISMATCH_WARNING =
  "L'impresa rilevata nel documento non coincide con l'impresa selezionata.";

const IMPRESA_STOPWORDS = new Set([
  "di",
  "del",
  "della",
  "dei",
  "degli",
  "delle",
  "e",
  "il",
  "la",
  "le",
  "lo",
  "gli",
  "un",
  "una",
  "srl",
  "srls",
  "spa",
  "sas",
  "snc",
  "ss",
]);

function normalizeImpresaName(name) {
  return String(name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\./g, "")
    .replace(/[,;'"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function impresaTokens(name) {
  const normalized = normalizeImpresaName(name);
  return normalized
    .split(/\s+/)
    .map(t => t.replace(/[^a-z0-9]/g, ""))
    .filter(t => t.length >= 2 && !IMPRESA_STOPWORDS.has(t));
}

/** Confronto tollerante tra impresa selezionata e nome estratto dal documento */
export function impresaNamesReasonablyMatch(selectedName, extractedName) {
  const selected = String(selectedName || "").trim();
  const extracted = String(extractedName || "").trim();
  if (!extracted) return true;
  if (!selected) return true;

  const a = normalizeImpresaName(selected);
  const b = normalizeImpresaName(extracted);
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  const tokA = impresaTokens(selected);
  const tokB = impresaTokens(extracted);
  if (!tokA.length || !tokB.length) return true;

  const setB = new Set(tokB);
  const common = tokA.filter(t => setB.has(t)).length;
  const smaller = Math.min(tokA.length, tokB.length);
  return common / smaller >= 0.6;
}

export function appendImpresaMismatchWarning(warnings, extractedImpresa, selectedImpresa) {
  const list = Array.isArray(warnings) ? [...warnings] : [];
  const extracted = String(extractedImpresa || "").trim();
  if (!extracted) return list;
  if (impresaNamesReasonablyMatch(selectedImpresa, extracted)) return list;
  if (!list.includes(IMPRESA_MISMATCH_WARNING)) list.push(IMPRESA_MISMATCH_WARNING);
  return list;
}

/** Converte YYYY-MM-DD in dd/mm/yy per l'app */
export function formatIsoDateToApp(iso) {
  if (!iso || typeof iso !== "string") return null;
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1].slice(-2)}`;
}

/** Parser risposta dedicata riferimenti pagina POS. */
export function parsePosReferencesJsonResponse(text) {
  let s = String(text || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const st = s.indexOf("{");
  if (st === -1) throw new Error("Risposta riferimenti pagina non valida.");
  let depth = 0;
  let end = -1;
  for (let i = st; i < s.length; i++) {
    if (s[i] === "{") depth++;
    else if (s[i] === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) {
    s = s.slice(st).replace(/,\s*$/, "");
    const ob = (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length;
    for (let i = 0; i < ob; i++) s += "}";
  } else {
    s = s.slice(st, end + 1);
  }
  const parsed = JSON.parse(s);
  return {
    checklist_evidence: Array.isArray(parsed?.checklist_evidence)
      ? parsed.checklist_evidence
      : [],
    warnings: Array.isArray(parsed?.warnings) ? parsed.warnings.slice(0, 5) : [],
  };
}

export function parseAiJsonResponse(text) {
  let s = String(text || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const st = s.indexOf("{");
  if (st === -1) throw new Error("Documento non leggibile dall'AI.");
  let depth = 0;
  let end = -1;
  for (let i = st; i < s.length; i++) {
    if (s[i] === "{") depth++;
    else if (s[i] === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) {
    s = s.slice(st).replace(/,\s*$/, "");
    const ob = (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length;
    for (let i = 0; i < ob; i++) s += "}";
  } else {
    s = s.slice(st, end + 1);
  }
  const parsed = JSON.parse(s);
  return normalizeAiPayload(parsed);
}

const GENERIC_EXCERPT_PATTERNS = [
  /^piano\s+operativo/i,
  /^pos\b/i,
  /^sicurezza\b/i,
  /^documento\b/i,
  /^allegato\b/i,
  /^sezione\b/i,
  /^vedi\b/i,
  /^pag\.\s*\d+\s*$/i,
  /^n\.?\s*a\.?$/i,
  /^non\s+specificato/i,
  /^presente\b/i,
  /^si\b$/i,
  /^ok\b$/i,
  /^conforme\b/i,
  /^riferimento\b/i,
];

function parsePageNumber(page) {
  if (page == null || page === "") return null;
  const raw = String(page).trim().replace(/^pag\.?\s*/i, "");
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isGenericExcerpt(excerpt) {
  const t = String(excerpt ?? "").trim();
  if (t.length < MIN_CHECKLIST_EXCERPT_LENGTH) return true;
  const lower = safeLower(t);
  return GENERIC_EXCERPT_PATTERNS.some(pattern => pattern.test(lower));
}

function isKnownChecklistId(id) {
  return CHECKLIST_ID_SET.has(String(id ?? "").trim());
}

function isEvidenceFound(entry) {
  if (entry?.found === false) return false;
  if (entry?.found === true || entry?.found === "true") return true;
  return false;
}

function normalizeEvidenceEntry(entry) {
  const checklistId = String(entry?.checklist_id ?? entry?.id ?? "").trim();
  if (!isKnownChecklistId(checklistId)) return null;
  if (!isEvidenceFound(entry)) return null;

  const excerpt = String(entry?.excerpt ?? "").trim();
  const page = parsePageNumber(entry?.page);
  if (!page || !excerpt || isGenericExcerpt(excerpt)) return null;

  return {
    key: checklistId,
    page,
    excerpt,
    ref: { page, excerpt },
  };
}

function filterTrustedPageReferences(validated = []) {
  if (!validated.length) return {};

  const byPage = new Map();
  for (const item of validated) {
    if (!byPage.has(item.page)) byPage.set(item.page, []);
    byPage.get(item.page).push(item);
  }

  const trusted = [];
  for (const items of byPage.values()) {
    if (items.length >= 2) {
      const uniqueExcerpts = new Set(items.map(item => safeLower(item.excerpt)));
      const allGeneric = items.every(item => isGenericExcerpt(item.excerpt));
      const allSame = uniqueExcerpts.size === 1;
      if (allGeneric || allSame) continue;
    }
    trusted.push(...items);
  }

  const checkRefs = {};
  for (const item of trusted) {
    checkRefs[item.key] = item.formatted;
  }
  return checkRefs;
}

/** Da checklist_evidence AI → checkRefs applicabili. */
export function buildCheckRefsFromEvidence(checklistEvidence = []) {
  const validated = [];

  for (const entry of checklistEvidence || []) {
    const normalized = normalizeEvidenceEntry(entry);
    if (!normalized) continue;
    const formatted = formatCheckRef(normalized.ref);
    if (!formatted) continue;
    validated.push({ ...normalized, formatted });
  }

  return filterTrustedPageReferences(validated);
}

/** POS: valida ogni evidenza singolarmente (stessa pagina ammessa se excerpt distinti). */
export function buildCheckRefsFromEvidencePos(checklistEvidence = []) {
  const checkRefs = {};

  for (const entry of checklistEvidence || []) {
    const normalized = normalizeEvidenceEntry(entry);
    if (!normalized) continue;
    if (checkRefs[normalized.key]) continue;
    checkRefs[normalized.key] = normalized.formatted;
  }

  return checkRefs;
}

/** Voci checklist POS marcate come conformi e aggiornabili con riferimenti. */
export function getPosChecklistItemsForReferences(checks = {}) {
  return CHECKLIST_ITEMS.filter(item => {
    if (POS_CHECKLIST_EXCLUDED_IDS.includes(item.id)) return false;
    return checks[item.id] === "si";
  }).map(item => ({
    id: item.id,
    label: item.label,
    lettera: item.lettera,
  }));
}

/** Suddivide le voci in gruppi da analizzare separatamente (max N per gruppo). */
export function buildPosReferenceItemGroups(items = [], maxPerGroup = 6) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return [];

  const groups = [];
  let batch = [];

  for (const item of list) {
    batch.push(item);
    if (batch.length >= maxPerGroup) {
      groups.push(batch);
      batch = [];
    }
  }

  if (batch.length) groups.push(batch);

  return groups;
}

/** Riferimento attendibile solo con pagina valida ed excerpt specifico. */
export function isTrustworthyChecklistReference(ref) {
  if (ref == null) return false;
  if (typeof ref === "string") return false;
  if (typeof ref !== "object") return false;

  const page = parsePageNumber(ref.page);
  const excerpt = String(ref.excerpt ?? "").trim();
  if (!page || !excerpt || isGenericExcerpt(excerpt)) return false;
  return true;
}

export function formatCheckRef(ref) {
  if (!isTrustworthyChecklistReference(ref)) return null;
  const page = parsePageNumber(ref.page);
  return page ? `pag. ${page}` : null;
}

function normalizeAppliedPageRef(value) {
  const fromObject = formatCheckRef(value);
  if (fromObject) return fromObject;
  if (typeof value !== "string") return null;
  const page = parsePageNumber(value);
  return page ? `pag. ${page}` : null;
}

/**
 * Costruisce checkRefs da references.checklist (legacy) con filtro excerpt.
 */
export function buildSanitizedCheckRefs(refMap = {}) {
  const validated = [];

  for (const [key, ref] of Object.entries(refMap || {})) {
    if (key == null || key === "") continue;
    if (!isKnownChecklistId(key) && key !== "durc" && key !== "visura") continue;
    if (!isTrustworthyChecklistReference(ref)) continue;

    const page = parsePageNumber(ref.page);
    const excerpt = String(ref.excerpt ?? "").trim();
    const formatted = formatCheckRef(ref);
    if (!formatted) continue;

    validated.push({
      key: String(key),
      page,
      excerpt,
      formatted,
    });
  }

  return filterTrustedPageReferences(validated);
}

function normalizeExtractedData(raw = {}) {
  const codiceFiscaleImpresa =
    raw.codice_fiscale_impresa ?? raw.codice_fiscale ?? null;
  const codiceFiscaleLavoratore = raw.codice_fiscale_lavoratore ?? null;

  return {
    impresa: raw.impresa ?? null,
    codice_fiscale_impresa: codiceFiscaleImpresa,
    codice_fiscale: codiceFiscaleImpresa ?? codiceFiscaleLavoratore ?? null,
    lavoratore: raw.lavoratore ?? null,
    lavoratori: Array.isArray(raw.lavoratori)
      ? raw.lavoratori
          .map(n => {
            // L'AI può restituire stringhe o oggetti { nome, cognome, lavoratore }
            if (n && typeof n === "object") {
              return String(
                n.lavoratore || n.nominativo || [n.cognome, n.nome].filter(Boolean).join(" ") || ""
              ).trim();
            }
            return typeof n === "string" ? n.trim() : "";
          })
          .filter(n => n && !/object/i.test(n))
          .slice(0, 30)
      : null,
    codice_fiscale_lavoratore: codiceFiscaleLavoratore,
    mansione: raw.mansione ?? null,
    qualifica: raw.qualifica ?? null,
    data_emissione: raw.data_emissione ?? null,
    data_documento: raw.data_documento ?? null,
    data_giudizio: raw.data_giudizio ?? null,
    data_visita: raw.data_visita ?? null,
    data_erogazione: raw.data_erogazione ?? null,
    data_scadenza: raw.data_scadenza ?? null,
    periodicita_nuova_visita:
      raw.periodicita_nuova_visita ?? raw.periodicita ?? raw.nuova_visita ?? null,
    giudizio_idoneita: raw.giudizio_idoneita ?? raw.giudizio ?? null,
    ditta: raw.ditta ?? null,
    data_fine_contratto: raw.data_fine_contratto ?? null,
    data_inizio_rapporto: raw.data_inizio_rapporto ?? null,
    data_proroga: raw.data_proroga ?? null,
    data_inizio: raw.data_inizio ?? null,
    data_fine: raw.data_fine ?? null,
    figure:
      raw.figure && typeof raw.figure === "object"
        ? Object.fromEntries(
            ["datore_lavoro", "rspp", "medico_competente", "rls"].map(k => {
              const v = raw.figure[k];
              const s = typeof v === "string" ? v.trim() : v && typeof v === "object" ? String(v.nome || "").trim() : "";
              return [k, s && s.toLowerCase() !== "null" ? s : null];
            })
          )
        : null,
    medico: typeof raw.medico === "string" && raw.medico.trim() ? raw.medico.trim() : null,
    distaccante: raw.distaccante ?? null,
    distaccatario: raw.distaccatario ?? null,
    data_fine_distacco: raw.data_fine_distacco ?? null,
    documento_parziale:
      raw.documento_parziale === true || raw.documento_parziale === "true" ? true : null,
    ente: raw.ente ?? null,
    corso: raw.corso ?? null,
    tipo_contratto: raw.tipo_contratto ?? null,
    tipo_comunicazione: raw.tipo_comunicazione ?? null,
    durata_ore: raw.durata_ore ?? null,
    rischio: raw.rischio ?? null,
    soggetto_formatore: raw.soggetto_formatore ?? null,
    tipo_formazione: raw.tipo_formazione ?? null,
    attrezzatura: raw.attrezzatura ?? null,
  };
}

function addYearsIsoDate(isoYmd, years) {
  const norm = normalizeIsoDateOnly(isoYmd);
  if (!norm) return null;
  const [y, m, d] = norm.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setFullYear(date.getFullYear() + years);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

const COURSE_LABELS = {
  formazioneSpec: "Formazione specifica",
  preposto: "Preposto",
  antincendio: "Antincendio",
  ps: "Primo soccorso",
  ponteggiatori: "Ponteggi",
  mdt: "Macchine movimento terra",
  ple: "PLE",
  gruista: "Gru",
  confinati: "Spazi confinati",
  quota: "Lavori in quota / DPI III cat.",
  datoreLavoro: "Datore di lavoro",
  rls: "RLS",
};

function formatIsoDateIt(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || "");
}

/**
 * Riconcilia la scadenza scritta sull'attestato con quella di legge (data corso + anni regola).
 * Vale la data più vicina: un attestato non può allungare il termine fissato dalla norma.
 * Ogni scostamento viene segnalato nei warning dell'analisi.
 */
export function reconcileCourseExpiry({
  explicit = null,
  base = null,
  years = null,
  courseKey = "",
  lavoratore = "",
  mappingWarnings = [],
}) {
  const label =
    (COURSE_LABELS[courseKey] || courseKey || "Corso") +
    (lavoratore ? ` (${String(lavoratore).trim()})` : "");
  const hasRule = typeof years === "number" && years > 0;

  let declared = explicit || null;
  if (declared && base && declared <= base) {
    mappingWarnings.push(
      `${label}: la data indicata come scadenza (${formatIsoDateIt(declared)}) non è successiva alla data del corso; ignorata.`
    );
    declared = null;
  }

  const legal = base && hasRule ? addYearsIsoDate(base, years) : null;

  if (declared && legal) {
    if (declared > legal) {
      mappingWarnings.push(
        `${label}: l'attestato indica scadenza ${formatIsoDateIt(declared)}, ma per legge l'aggiornamento va fatto entro il ${formatIsoDateIt(legal)} (${years} anni dal corso). Usata la data di legge.`
      );
      return legal;
    }
    if (declared < legal) {
      mappingWarnings.push(
        `${label}: l'attestato indica scadenza ${formatIsoDateIt(declared)}, prima del termine di legge (${formatIsoDateIt(legal)}). Usata la data dell'attestato.`
      );
    }
    return declared;
  }

  if (declared) {
    if (hasRule) {
      mappingWarnings.push(
        `${label}: data del corso non rilevata; usata la scadenza riportata sull'attestato (${formatIsoDateIt(declared)}) senza verifica rispetto al termine di legge.`
      );
    }
    return declared;
  }

  return legal;
}

/** Scadenza formazione specifica (YYYY-MM-DD): la più vicina tra attestato e fine/erogazione + anni di legge. */
export function resolveFormazioneSpecScadenza(extracted = {}, mappingWarnings = []) {
  const explicit = normalizeIsoDateOnly(extracted.data_scadenza);
  const base =
    normalizeIsoDateOnly(extracted.data_fine) ||
    normalizeIsoDateOnly(extracted.data_erogazione || extracted.data_emissione);

  const resolved = reconcileCourseExpiry({
    explicit,
    base,
    years: FORMATION_SCADENZA.formazioneSpec,
    courseKey: "formazioneSpec",
    lavoratore: extracted.lavoratore,
    mappingWarnings,
  });
  if (resolved) return resolved;

  mappingWarnings.push(
    "Formazione: impossibile calcolare scadenza specifica (manca data_scadenza, data_fine e data_erogazione)."
  );
  return null;
}

function pushFormazioneWorker(updates, extracted, fields, mappingWarnings) {
  const w = workerFromExtracted(extracted, fields);
  if (w) {
    updates.maestranze.push(w);
    return;
  }
  const nome = String(extracted.lavoratore || "").trim();
  if (!nome) {
    mappingWarnings.push("Formazione: lavoratore non rilevato; maestranza non creata.");
  }
}

/** Normalizza una data in YYYY-MM-DD se possibile. */
function normalizeIsoDateOnly(value) {
  return normalizeDate(value);
}

/** YYYY-MM-DD, DD/MM/YYYY, DD/MM/YY (2000+YY). */
export function normalizeDate(value) {
  if (value == null || value === "") return null;
  const t = String(value).trim();
  if (!t || t === "—" || t === "✓") return null;
  if (t.toUpperCase() === "IND") return null;

  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }

  const slash = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (slash) {
    let year = parseInt(slash[3], 10);
    if (slash[3].length === 2) year = 2000 + year;
    return `${year}-${slash[2].padStart(2, "0")}-${slash[1].padStart(2, "0")}`;
  }

  const italian = parseItalianDate(t);
  if (italian) return italian;

  return null;
}

const IT_MONTHS: Record<string, string> = {
  GEN: "01",
  GENNAIO: "01",
  FEB: "02",
  FEBBRAIO: "02",
  MAR: "03",
  MARZO: "03",
  APR: "04",
  APRILE: "04",
  MAG: "05",
  MAGGIO: "05",
  GIU: "06",
  GIUGNO: "06",
  LUG: "07",
  LUGLIO: "07",
  AGO: "08",
  AGOSTO: "08",
  SET: "09",
  SETTEMBRE: "09",
  OTT: "10",
  OTTOBRE: "10",
  NOV: "11",
  NOVEMBRE: "11",
  DIC: "12",
  DICEMBRE: "12",
};

export function parseItalianDate(value) {
  const t = String(value || "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return null;

  const m = t.match(/(?:^|\s)(\d{1,2})\s+([A-Z]+)\s+(\d{2,4})(?:\s|$)/);
  if (!m) return null;

  const day = Number(m[1]);
  const month = IT_MONTHS[m[2]];
  if (!month) return null;

  let year = Number(m[3]);
  if (m[3].length === 2) year = 2000 + year;
  if (!Number.isFinite(year) || year < 1900 || year > 2200) return null;

  return `${year}-${month}-${String(day).padStart(2, "0")}`;
}

export const EXPIRING_DOCUMENT_RULES = {
  VISURA: { baseDate: "data_emissione", addMonths: 6 },
  FORMAZIONE_SPECIFICA: { baseDate: "data_fine_or_erogazione", addYears: 5 },
  FORMAZIONE_BASE_SPECIFICA: { baseDate: "data_fine_or_erogazione", addYears: 5 },
  // TODO: RSPP/RLS — usare solo data_scadenza esplicita finché non è definita durata configurata
};

const MAESTRANZA_EXPIRING_FIELDS = new Set([
  "idoneita",
  "formazioneSpec",
  "unilav",
  "preposto",
  "antincendio",
  "ps",
  "ponteggiatori",
  "mdt",
  "ple",
  "gruista",
  "confinati",
  "quota",
]);

const MAESTRANZA_BOOLEAN_FIELDS = new Set(["formazioneBase", "dpi"]);

export function shouldUpdateUnilavField(currentValue, newValue) {
  if (isFieldEmpty(newValue)) return false;
  const newUpper = String(newValue).trim().toUpperCase();
  if (isFieldEmpty(currentValue)) return true;
  const curUpper = String(currentValue).trim().toUpperCase();

  if (newUpper === "IND") {
    return curUpper !== "IND";
  }
  if (curUpper === "IND") {
    return false;
  }

  const newIso = normalizeDate(newValue);
  if (!newIso) return false;
  const curIso = normalizeDate(currentValue);
  if (!curIso) return true;
  return newIso > curIso;
}

export function shouldUpdateExpiringField(currentValue, newValue, fieldKey = "") {
  if (isFieldEmpty(newValue)) return false;
  if (fieldKey === "unilav") return shouldUpdateUnilavField(currentValue, newValue);
  if (isFieldEmpty(currentValue)) return true;

  const newIso = normalizeDate(newValue);
  if (!newIso) return false;
  const curIso = normalizeDate(currentValue);
  if (!curIso) return true;
  return newIso > curIso;
}

function addMonthsIsoDate(isoYmd, months) {
  const norm = normalizeDate(isoYmd);
  if (!norm) return null;
  const [y, m, d] = norm.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setMonth(date.getMonth() + months);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function toAppDateFromIso(iso) {
  if (!iso) return null;
  return formatIsoDateToApp(iso) || iso;
}

export function resolveVisuraScadenza(extracted = {}) {
  const explicit = normalizeDate(extracted.data_scadenza);
  if (explicit) return explicit;
  const emissione = normalizeDate(
    extracted.data_emissione || extracted.data_documento
  );
  if (emissione) return addMonthsIsoDate(emissione, EXPIRING_DOCUMENT_RULES.VISURA.addMonths);
  return null;
}

export function parseIdoneitaPeriodYears(extracted = {}) {
  const anniNum = Number(extracted.periodicita_nuova_visita_anni);
  if (anniNum === 1 || anniNum === 2 || anniNum === 3 || anniNum === 5) return anniNum;
  if (Number.isFinite(anniNum) && anniNum > 0 && anniNum <= 10) return Math.round(anniNum);

  const candidates = [
    extracted.periodicita_nuova_visita,
    extracted.periodicita,
    extracted.periodicita_anni,
    extracted.nuova_visita,
    extracted.periodicita_evidence,
    extracted.data_visita,
    extracted.data_giudizio,
    extracted.note,
    extracted.summary,
    ...Object.values(extracted || {}).filter(v => typeof v === "string"),
  ]
    .filter(Boolean)
    .map(v =>
      String(v)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
    );

  for (const text of candidates) {
    if (/periodicit.*annual/.test(text)) return 1;
    if (/tra\s+1\s*ann|tra\s+un\s+anno|tra\s+1\s*anni|\b1\s*anno\b/.test(text)) return 1;
    if (/\b2\s*ann|tra\s+2\s*ann/.test(text)) return 2;
    if (/\b3\s*ann|tra\s+3\s*ann/.test(text)) return 3;
    if (/\b5\s*ann|tra\s+5\s*ann/.test(text)) return 5;
    const traM = text.match(/tra\s+(\d+)\s*ann/i);
    if (traM) {
      const years = Number(traM[1]);
      if (Number.isFinite(years) && years > 0 && years <= 10) return years;
    }
    const m = text.match(/(\d+)\s*ann/);
    if (m) {
      const years = Number(m[1]);
      if (Number.isFinite(years) && years > 0 && years <= 10) return years;
    }
  }
  return null;
}

export function calculateHealthExpiry(extracted = {}, mappingWarnings = []) {
  const dataVisitaRaw =
    extracted.data_visita || extracted.data_giudizio || extracted.data_emissione || null;
  const dataScadenzaRaw = extracted.data_scadenza || null;
  const periodicitaRaw =
    extracted.periodicita_nuova_visita ||
    extracted.periodicita ||
    extracted.nuova_visita ||
    null;

  const dataVisitaParsed =
    normalizeDate(extracted.data_visita) ||
    normalizeDate(extracted.data_giudizio) ||
    normalizeDate(extracted.data_emissione) ||
    normalizeDate(dataVisitaRaw);
  const dataScadenzaParsed = normalizeDate(dataScadenzaRaw);
  const periodicitaYears = parseIdoneitaPeriodYears(extracted);

  let calculatedExpiry = null;
  let reasonIfNotApplied = null;

  const explicitIsVisitMislabel =
    dataScadenzaParsed && dataVisitaParsed && dataScadenzaParsed === dataVisitaParsed;

  if (dataScadenzaParsed && !explicitIsVisitMislabel) {
    calculatedExpiry = dataScadenzaParsed;
  } else if (dataVisitaParsed && periodicitaYears) {
    calculatedExpiry = addYearsIsoDate(dataVisitaParsed, periodicitaYears);
  } else if (dataVisitaParsed && !periodicitaYears) {
    reasonIfNotApplied = "Periodicità visita non rilevabile dal documento.";
    mappingWarnings.push(reasonIfNotApplied);
  }

  return {
    dataVisitaRaw,
    dataVisitaParsed,
    periodicitaRaw,
    periodicitaYears,
    dataScadenzaRaw,
    calculatedExpiry,
    reasonIfNotApplied,
  };
}

export function resolveIdoneitaScadenza(extracted = {}, mappingWarnings = []) {
  const result = calculateHealthExpiry(extracted, mappingWarnings);
  return result.calculatedExpiry;
}

function pickIdoneitaIncomingFields(worker = {}) {
  const out = { nome: worker.nome };
  if (worker.codiceFiscale) out.codiceFiscale = worker.codiceFiscale;
  if (worker.idoneita) out.idoneita = worker.idoneita;
  if (worker.qualifica) out.qualifica = worker.qualifica;
  if (worker.datore) out.datore = worker.datore;
  if (worker.appartenenza) out.appartenenza = worker.appartenenza;
  return out;
}

function formationYearsForKey(courseKey) {
  const key = courseKey === "ponteggiatori" ? "ponteggi" : courseKey;
  return FORMATION_SCADENZA[key];
}

/** Scadenza attestato (YYYY-MM-DD): la più vicina tra quella dell'attestato e fine/erogazione + anni di legge. */
export function resolveWorkerCourseFieldValue(extracted = {}, courseKey, mappingWarnings = []) {
  const explicit = normalizeDate(extracted.data_scadenza);
  const yearsRule = formationYearsForKey(courseKey);
  const base = normalizeDate(
    extracted.data_fine || extracted.data_erogazione || extracted.data_emissione
  );

  if (typeof yearsRule !== "number") {
    // Nessuna periodicità configurata (es. RLS): comportamento invariato.
    return explicit || base || null;
  }

  return reconcileCourseExpiry({
    explicit,
    base,
    years: yearsRule,
    courseKey,
    lavoratore: extracted.lavoratore,
    mappingWarnings,
  });
}

const GENERIC_FORMATION_ONLY_RE =
  /(^|\s)(corso|formazione|sicurezza|art\.?\s*37|d\.?lgs\.?\s*81\/?08|accordo\s+stato[\s-]regioni)(\s|$)/;

/**
 * Documenti dell'impresa che non sono attestati né nomine: si riconoscono prima di tutto,
 * altrimenti parole come "per accettazione" o "RLS" li mandano nella casella sbagliata.
 */
const STRONG_DOC_RULES = [
  {
    type: "PRESA_VISIONE_PSC",
    patterns: [
      /presa[\s_-]*visione.{0,60}\bpsc\b/,
      /presa[\s_-]*visione.{0,60}piano di sicurezza e coordinamento/,
      /\bpsc\b.{0,60}presa[\s_-]*visione/,
    ],
  },
  {
    type: "DICHIARAZIONE_ITP",
    patterns: [
      /idoneita tecnico[\s-]*professionale/,
      /allegato[\s_-]*xvii\b/,
      /\ball\.?[\s_-]*xvii\b/,
      /(^|[^a-z])itp([^a-z]|$)/,
    ],
  },
  {
    type: "DICHIARAZIONE_ART14",
    patterns: [
      /dichiarazione.{0,40}art(icolo)?\.?[\s_-]*14\b/,
      /art(icolo)?\.?[\s_-]*14\b.{0,60}(sospension|provvediment)/,
      /provvediment[io] di sospensione/,
    ],
  },
  { type: "DOMA", patterns: [/(^|[^a-z])doma([^a-z]|$)/, /organico medio annuo/] },
  {
    type: "PATENTE_CREDITI",
    patterns: [/patente[\s_-]+(a[\s_-]+)?(crediti|punti)/],
  },
  {
    type: "POLIZZA_RCT",
    patterns: [/(^|[^a-z])rc[to]([^a-z]|$)/, /responsabilita civile/, /\bpolizza\b/],
  },
  {
    type: "DVR",
    patterns: [/(^|[^a-z])dvr([^a-z]|$)/, /documento (di )?valutazione (dei )?rischi/],
    unless: /piano operativo|(^|[^a-z])pos([^a-z]|$)/,
  },
  {
    type: "DOCUMENTO_IDENTITA",
    patterns: [/carta d.?identita/, /documento d.?identita/, /\bpassaporto\b/],
  },
];

function matchStrongDocRule(text) {
  for (const rule of STRONG_DOC_RULES) {
    if (rule.unless && rule.unless.test(text)) continue;
    if (rule.patterns.some(pattern => pattern.test(text))) return rule.type;
  }
  return null;
}

const DOC_CLASSIFICATION_RULES = [
  {
    type: "UNILAV",
    patterns: [
      /comunicazione obbligatoria/,
      /trasformazione/,
      /assunzione/,
      /proroga/,
      /cessazione/,
      /anagrafica lavoratore/,
      /tipo rapporto/,
    ],
  },
  {
    type: "IDONEITA",
    patterns: [
      /certificat[oa] di idoneita alla mansione/,
      /idoneo con prescrizioni/,
      /\bidoneo\b/,
      /medico competente/,
      /visita medica/,
      /\bmansione\b/,
    ],
  },
  {
    type: "CONSEGNA_DPI",
    patterns: [
      /dichiarazione consegna dpi/,
      /verbale consegna dpi/,
      /consegna dispositivi di protezione individuale/,
      /elmetto/,
      /scarpe antinfortunistiche/,
      /imbracatura/,
      /\bguanti\b/,
      /occhiali/,
    ],
  },
  {
    type: "RLS",
    patterns: [
      /rappresentanti dei lavoratori per la sicurezza/,
      /\bcorso rls\b/,
      /\bformazione rls\b/,
      /\brls\b/,
    ],
  },
  { type: "RSPP", patterns: [/\brspp\b/, /responsabile del servizio di prevenzione/] },
  { type: "ASPP", patterns: [/\baspp\b/, /addetto servizio prevenzione/] },
  {
    type: "PREPOSTO",
    patterns: [
      /\bpreposto\b/,
      /corso preposto/,
      /aggiornamento preposto/,
      /preposto di cantiere/,
    ],
  },
  {
    type: "ANTINCENDIO",
    patterns: [
      /antincendio/,
      /prevenzione incendi/,
      /addetto emergenza incendio/,
      /evacuazione/,
      /livello [123]/,
    ],
  },
  {
    type: "PRIMO_SOCCORSO",
    patterns: [/primo soccorso/, /addetto primo soccorso/, /gruppo [abc]/],
  },
  {
    type: "GRU",
    patterns: [
      /\bgru\b/,
      /gru a torre/,
      /gru mobile/,
      /gru per autocarro/,
      /conduzione di gru/,
    ],
  },
  {
    type: "MMT",
    patterns: [
      /macchine movimento terra/,
      /movimento terra/,
      /escavatore/,
      /pala caricatrice/,
      /\bterna\b/,
      /autoribaltabile/,
    ],
  },
  { type: "PLE", patterns: [/\bple\b/, /piattaforme di lavoro elevabili/] },
  { type: "PONTEGGI", patterns: [/ponteggi/, /ponteggio metallico/] },
  { type: "SPAZI_CONFINATI", patterns: [/spazi confinati/, /ambienti confinati/] },
  {
    type: "LAVORI_QUOTA",
    patterns: [
      /lavori[\s_-]*(in[\s_-]*)?quota/,
      /dpi[\s_-]*(di[\s_-]*)?(iii|3|terza)[\s_^°a]*cat/,
      /anticaduta/,
      /cadute? dall.?alto/,
    ],
  },
  {
    type: "CORSO_DATORE_LAVORO",
    patterns: [
      /(formazione|corso|aggiornamento).{0,20}datori? di lavoro/,
      /(^|[^a-z])ddl([^a-z]|$)/,
    ],
  },
  {
    // Aggiornamento quinquennale lavoratori: riguarda la formazione specifica
    type: "FORMAZIONE_SPECIFICA",
    patterns: [
      /(^|[^a-z])fs[\s_-]*agg/,
      /aggiornamento.{0,40}formazione (specifica|lavoratori)/,
      /aggiornamento quinquennale/,
    ],
  },
  {
    type: "FORMAZIONE_BASE_SPECIFICA",
    patterns: [
      /(^|[^a-z])fgfs([^a-z]|$)/,
      /generale\s*(e|ed|\+)\s*specifica/,
      /modulo generale.*modulo specifico/,
    ],
  },
  {
    type: "FORMAZIONE_BASE_SPECIFICA",
    patterns: [
      /formazione lavoratori/,
      /generale e specifica|base e specifica/,
      /rischio (alto|medio|basso)/,
    ],
    requireAll: true,
  },
  {
    type: "FORMAZIONE_SPECIFICA",
    patterns: [/formazione specifica/, /rischio (alto|medio|basso)/],
  },
  { type: "FORMAZIONE_BASE", patterns: [/formazione generale/, /formazione lavoratori/] },
];

const FORMAZIONE_EXCLUSION_RE =
  /(\brls\b|preposto|antincendio|primo soccorso|\bgru\b|escavatore|macchine movimento terra|\bple\b|ponteggi|lavori[\s_-]*(in[\s_-]*)?quota|anticaduta|datori? di lavoro)/;

const NOMINA_DESIGNATION_RE =
  /\b(nomina|designazione|incarico|incaricat[oa]|designat[oa]|conferimento\s+incarico|per\s+accettazione|firma\s+per\s+accettazione|lavoratore\s+incaricat[oa]|addett[oa]\s+designat[oa])\b/;

const TRAINING_ATTESTATION_RE =
  /attestato\s+(di\s+)?(frequenza|formazione|aggiornamento)|attestato\s+corso|corso\s+di\s+(formazione|aggiornamento)|programma\s+didattico|verifica\s+finale|soggetto\s+formatore|partecipazione\s+al\s+corso|svolgimento\s+del\s+corso|esito\s+(positivo\s+)?del\s+corso|frequenza\s+al\s+corso|\bdurata\b.*\bore\b|\b\d{1,3}\s*ore\b/;

export const NOMINA_ANALYSIS_UI = {
  title: "Documento riconosciuto come nomina/designazione",
  body: "Il documento non è un attestato formativo e non aggiorna le scadenze della maestranza.",
  appliedSummary: "Nessun aggiornamento applicato alle scadenze formative.",
};

export const NOMINA_ANALYSIS_WARNINGS = [
  "Documento di nomina/designazione: non è un attestato formativo.",
  "Per aggiornare la scadenza è necessario caricare l'attestato di formazione o aggiornamento.",
];

export function isNominaDocumentType(documentType) {
  return String(documentType || "")
    .toUpperCase()
    .startsWith("NOMINA_");
}

export function buildNominaSkippedChanges(documentType) {
  return {
    document: {
      reason: "documento di nomina/designazione, non attestato formativo",
      document_type: documentType,
      proposed: "nessun aggiornamento scadenze formative",
    },
  };
}

function classificationBlob(payload = {}, fileName = "") {
  const extracted = payload.extracted_data || payload;
  return [
    fileName,
    extracted.corso,
    payload.summary,
    extracted.tipo_formazione,
    extracted.rischio,
    extracted.soggetto_formatore,
    extracted.attrezzatura,
  ]
    .filter(Boolean)
    .join(" ");
}

function hasTrainingAttestationSignals(text, extracted = {}) {
  if (TRAINING_ATTESTATION_RE.test(text)) return true;
  if (extracted.durata_ore != null && String(extracted.durata_ore).trim() !== "") {
    return true;
  }
  if (extracted.soggetto_formatore) return true;
  if (extracted.data_inizio && extracted.data_fine) return true;
  const corso = safeLower(extracted.corso || "");
  if (/attestato|corso\s+di|formazione\s+per\s+addett/.test(corso)) return true;
  return false;
}

function hasNominaDesignationSignals(text) {
  return NOMINA_DESIGNATION_RE.test(text);
}

function resolveNominaSubtype(text) {
  if (/medico\s+competente/.test(text)) return "NOMINA_MEDICO_COMPETENTE";
  if (/primo\s+soccorso|pronto\s+soccorso|\bps\b/.test(text)) {
    return "NOMINA_PRIMO_SOCCORSO";
  }
  if (/antincendio|prevenzione\s+incendi|addett[oa]?\s+antincendio/.test(text)) {
    return "NOMINA_ANTINCENDIO";
  }
  if (/preposto/.test(text)) return "NOMINA_PREPOSTO";
  if (/\brls\b|rappresentante\s+(dei\s+)?lavoratori/.test(text)) return "NOMINA_RLS";
  if (/\baspp\b/.test(text)) return "NOMINA_ASPP";
  if (/\brspp\b/.test(text)) return "NOMINA_RSPP";
  return "NOMINA_GENERICA_SICUREZZA";
}

export function resolveAntincendioExpiryIso(extracted = {}, mappingWarnings = []) {
  return resolveWorkerCourseFieldValue(extracted, "antincendio", mappingWarnings);
}

export function resolveGruExpiryIso(extracted = {}, mappingWarnings = []) {
  return resolveWorkerCourseFieldValue(extracted, "gruista", mappingWarnings);
}

export function resolveDocumentTypeWithPriority(payload = {}, fileName = "") {
  const extracted = payload.extracted_data || {};
  const text = safeLower(
    classificationBlob(payload, fileName)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
  );

  const strong = matchStrongDocRule(text);
  if (strong) return strong;

  const isNomina = hasNominaDesignationSignals(text);
  const isTraining = hasTrainingAttestationSignals(text, extracted);

  if (isNomina && !isTraining) {
    const aiType = String(payload.document_type || "").toUpperCase();
    if (aiType.startsWith("NOMINA_") && aiType !== "NOMINA_GENERICA_SICUREZZA") return aiType;
    return resolveNominaSubtype(text);
  }

  for (const rule of DOC_CLASSIFICATION_RULES) {
    const matches = rule.patterns.filter(pattern => pattern.test(text));
    if (!matches.length) continue;
    if (rule.requireAll && matches.length < rule.patterns.length) continue;
    if (
      (rule.type === "FORMAZIONE_BASE_SPECIFICA" ||
        rule.type === "FORMAZIONE_SPECIFICA" ||
        rule.type === "FORMAZIONE_BASE") &&
      FORMAZIONE_EXCLUSION_RE.test(text)
    ) {
      continue;
    }
    return rule.type;
  }

  const type = payload.document_type;
  if (type == null || type === "") return "DOCUMENTO_SCONOSCIUTO";
  const aiType = String(type).toUpperCase();
  if (
    (aiType === "FORMAZIONE_BASE" ||
      aiType === "FORMAZIONE_SPECIFICA" ||
      aiType === "FORMAZIONE_BASE_SPECIFICA") &&
    FORMAZIONE_EXCLUSION_RE.test(text)
  ) {
    return "DOCUMENTO_SCONOSCIUTO";
  }
  if (aiType === "ANTINCENDIO" && !/antincendio|incendio|evacuazione|livello [123]/.test(text)) {
    return "DOCUMENTO_SCONOSCIUTO";
  }
  if (aiType === "MMT" && !/movimento terra|escavatore|terna|pala caricatrice/.test(text)) {
    return "DOCUMENTO_SCONOSCIUTO";
  }
  if (aiType === "RLS" && !/\brls\b|rappresentanti dei lavoratori per la sicurezza/.test(text)) {
    return "DOCUMENTO_SCONOSCIUTO";
  }
  if (aiType === "CONSEGNA_DPI" && !/consegna .*dpi|dispositivi di protezione individuale/.test(text)) {
    return "DOCUMENTO_SCONOSCIUTO";
  }
  if (aiType === "ALTRO" || aiType === "UNKNOWN") return "DOCUMENTO_SCONOSCIUTO";
  return aiType;
}

export function inferIdoneitaPeriodicityHint(text = "") {
  const t = String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ");

  if (!t.trim()) return null;
  if (
    /periodicit.*annual|tra\s+un\s+anno|tra\s+1\s*ann|tra\s+1\s*anni|nuova visita.*1\s*ann|rivedibile.*1\s*ann/.test(
      t
    )
  ) {
    return "1 anno";
  }
  if (/tra\s+2\s*ann|periodicit.*biennal/.test(t)) return "2 anni";
  if (/tra\s+3\s*ann|periodicit.*triennal/.test(t)) return "3 anni";
  if (/tra\s+5\s*ann|periodicit.*quinquennal/.test(t)) return "5 anni";
  return null;
}

function hasTypeHardEvidence(documentType, payload = {}, fileName = "") {
  const text = safeLower(
    classificationBlob(payload, fileName)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
  );
  switch (String(documentType || "").toUpperCase()) {
    case "ANTINCENDIO":
      return /antincendio|incendio|emergenza incendio|evacuazione|livello [123]/.test(text);
    case "RLS":
      return /\brls\b|rappresentanti dei lavoratori per la sicurezza/.test(text);
    case "MMT":
      return /movimento terra|escavatore|pala caricatrice|terna|macchine movimento terra/.test(
        text
      );
    case "FORMAZIONE_BASE_SPECIFICA":
      return /lavorator|(^|[^a-z])fgfs([^a-z]|$)/.test(text) && /generale|specifica|rischio|fgfs/.test(text);
    case "CONSEGNA_DPI":
      return /consegna .*dpi|dispositivi di protezione individuale|verbale consegna dpi/.test(
        text
      );
    default:
      return true;
  }
}

function findMaestranzaIndex(maestranze, worker) {
  const cf = normalizeCodiceFiscale(worker.codiceFiscale || "");
  if (cf) {
    const byCf = maestranze.findIndex(m => {
      const mcf = normalizeCodiceFiscale(m.codiceFiscale || "");
      return mcf && mcf === cf;
    });
    if (byCf >= 0) return { index: byCf, ambiguous: false };
  }

  const candidates = maestranze
    .map((m, index) => ({ index, score: nameSimilarity(m.nome, worker.nome) }))
    .filter(x => x.score >= 0.8)
    .sort((a, b) => b.score - a.score);

  if (candidates.length === 1) {
    return { index: candidates[0].index, ambiguous: false };
  }
  if (candidates.length > 1) {
    // Corrispondenza esatta unica: vince anche se altri nomi somigliano
    if (candidates[0].score >= 0.999 && candidates[1].score < 0.999) {
      return { index: candidates[0].index, ambiguous: false };
    }
    return { index: -1, ambiguous: true };
  }
  return { index: -1, ambiguous: false };
}

function shouldUpdateBooleanMaestranzaField(currentValue, newValue) {
  const isOn =
    newValue === true ||
    newValue === "true" ||
    newValue === "✓" ||
    newValue === "si" ||
    newValue === "Sì";
  if (!isOn) return false;
  return !(
    currentValue === true ||
    currentValue === "true" ||
    currentValue === "✓" ||
    currentValue === "si" ||
    currentValue === "Sì"
  );
}

/**
 * Valore campo UNILAV per maestranza: "IND" o data fine/scadenza (YYYY-MM-DD).
 */
export function resolveUnilavFromExtracted(extracted = {}, mappingWarnings = []) {
  const tipoContratto = safeLower(extracted.tipo_contratto || "");
  const tipoComunicazione = safeLower(extracted.tipo_comunicazione || "");

  const dataFine = normalizeIsoDateOnly(extracted.data_fine_contratto);
  const dataScadenza = normalizeIsoDateOnly(extracted.data_scadenza);
  const dataProroga = normalizeIsoDateOnly(extracted.data_proroga);

  const isProroga =
    /proroga/.test(tipoComunicazione) ||
    /proroga/.test(tipoContratto) ||
    /comunicazione\s+obbligatoria\s+di\s+proroga/.test(tipoComunicazione);

  const isIndeterminato = /indeterminat/.test(tipoContratto);
  const isDeterminato = /determinato/.test(tipoContratto) && !isIndeterminato;

  const hasEndDate = Boolean(dataFine || dataScadenza || dataProroga);

  if (hasEndDate) {
    if (isProroga) {
      return dataProroga || dataScadenza || dataFine;
    }
    return dataFine || dataScadenza || dataProroga;
  }

  if (isDeterminato) {
    mappingWarnings.push(
      "UNILAV: rapporto a tempo determinato senza data di fine/scadenza/proroga rilevata."
    );
    return null;
  }

  if (isIndeterminato) {
    return "IND";
  }

  if (!tipoContratto.trim()) {
    mappingWarnings.push("UNILAV: tipo contratto non chiaro; campo UNILAV non aggiornato.");
    return null;
  }

  mappingWarnings.push(
    "UNILAV: impossibile determinare scadenza o indeterminato; campo non aggiornato."
  );
  return null;
}

function normalizeAiPayload(raw) {
  const documentType = raw?.document_type;
  const summary = String(raw?.summary ?? "").trim();

  return {
    document_type:
      documentType == null || documentType === "" ? "ALTRO" : String(documentType),
    confidence: typeof raw?.confidence === "number" ? raw.confidence : 0,
    summary: summary.length > 200 ? summary.slice(0, 200) : summary,
    extracted_data: normalizeExtractedData(raw?.extracted_data || {}),
    warnings: Array.isArray(raw?.warnings) ? raw.warnings.slice(0, 5) : [],
  };
}

function enrichCheckRefsFromReferences(
  updates,
  references = {},
  _documentType = "",
  checklistEvidence = []
) {
  const fromLegacy = buildSanitizedCheckRefs(references?.checklist || {});
  const fromEvidence = buildCheckRefsFromEvidence(checklistEvidence);
  const checkRefs = { ...fromLegacy, ...fromEvidence };
  return { ...updates, checkRefs };
}

function extractWorkerQualifica(extracted = {}) {
  const raw = String(extracted.qualifica || extracted.mansione || "").trim();
  if (!raw || isFormationLikeQualifica(raw)) return null;
  return raw;
}

function workerFromExtracted(extracted, fields = {}, options = {}) {
  const nome = normalizeWorkerName(extracted.lavoratore || "");
  if (!nome) return null;
  const w = { nome, ...fields };
  const cf = normalizeCodiceFiscale(extracted.codice_fiscale_lavoratore || "");
  if (cf) w.codiceFiscale = cf;
  if (options.withQualifica) {
    const qualifica = extractWorkerQualifica(extracted);
    if (qualifica) w.qualifica = qualifica;
  }
  return w;
}

/**
 * Mapping deterministico da tipo documento + extracted_data → updates
 */
/** Documenti dell'impresa: se intestati a un'altra impresa non spuntano niente. */
const COMPANY_DOC_TYPES = new Set([
  "DURC",
  "VISURA",
  "DVR",
  "DICHIARAZIONE_ART14",
  "DOMA",
  "DICHIARAZIONE_ITP",
  "PATENTE_CREDITI",
  "POLIZZA_RCT",
  "PRESA_VISIONE_PSC",
  "CORSO_DATORE_LAVORO",
  "RSPP",
  "RLS",
]);

/**
 * Datore di lavoro risultante dal documento rispetto all'impresa selezionata.
 * altra: nome dell'altra impresa se diversa; stessa: true se coincide; null se non si sa.
 */
export function resolveEmployerMatch(extracted = {}, impresaNome = "") {
  const emp = String(extracted?.impresa || extracted?.ditta || "").trim();
  const sel = String(impresaNome || "").trim();
  if (!emp || !sel) return { emp, altra: null, stessa: false };
  const stessa = impresaNamesReasonablyMatch(sel, emp);
  return { emp, altra: stessa ? null : emp, stessa };
}

export function mapExtractedToUpdates(documentType, extracted = {}, meta = {}) {
  const type = safeLower(documentType || "ALTRO").toUpperCase();
  const updates = {
    checklist: {},
    checkRefs: {},
    allegati: {},
    allegatiScadenze: {},
    maestranze: [],
  };
  const mappingWarnings = [];

  const scadenzaIso = normalizeDate(extracted.data_scadenza);
  const scadenzaApp = scadenzaIso ? toAppDateFromIso(scadenzaIso) : null;
  const confidence = typeof meta.confidence === "number" ? meta.confidence : 0;

  const employer = resolveEmployerMatch(extracted, meta.impresaNome);

  if (type.startsWith("NOMINA_")) {
    mappingWarnings.push(...NOMINA_ANALYSIS_WARNINGS);
    const nominaAllegato = NOMINA_ALLEGATI[type];
    if (nominaAllegato && employer.altra) {
      mappingWarnings.push(
        `Nomina intestata a ${employer.altra}, non all'impresa selezionata: allegato "${nominaAllegato}" non spuntato.`
      );
    } else if (nominaAllegato) {
      updates.allegati[nominaAllegato] = true;
      if (type === "NOMINA_RSPP" || type === "NOMINA_RLS") {
        mappingWarnings.push(`Allegato "${nominaAllegato}": nomina presente, verificare anche l'attestato di formazione.`);
      }
    }
    return { updates, mappingWarnings };
  }

  switch (type) {
    case "DURC":
      updates.checklist.durc = "si";
      updates.allegati.durc = true;
      if (scadenzaApp) updates.allegatiScadenze.durc = scadenzaApp;
      break;
    case "POS":
      mappingWarnings.push(...applyPosChecklistMapping(updates, confidence));
      break;
    case "VISURA": {
      updates.checklist.visura = "si";
      updates.allegati.visura = true;
      const visuraScad = resolveVisuraScadenza(extracted);
      if (visuraScad) updates.allegatiScadenze.visura = toAppDateFromIso(visuraScad);
      break;
    }
    case "FORMAZIONE_BASE": {
      pushFormazioneWorker(
        updates,
        extracted,
        { formazioneBase: true },
        mappingWarnings
      );
      break;
    }
    case "FORMAZIONE_SPECIFICA": {
      const spec = resolveFormazioneSpecScadenza(extracted, mappingWarnings);
      const fields = {};
      if (spec) fields.formazioneSpec = spec;
      pushFormazioneWorker(updates, extracted, fields, mappingWarnings);
      break;
    }
    case "FORMAZIONE_BASE_SPECIFICA": {
      const spec = resolveFormazioneSpecScadenza(extracted, mappingWarnings);
      const fields = { formazioneBase: true };
      if (spec) fields.formazioneSpec = spec;
      pushFormazioneWorker(updates, extracted, fields, mappingWarnings);
      break;
    }
    case "IDONEITA": {
      const idoneitaIso = resolveIdoneitaScadenza(extracted, mappingWarnings);
      // L'idoneità vale solo per il datore di lavoro per cui è stata rilasciata
      let fields;
      if (employer.altra) {
        fields = { datore: employer.altra, appartenenza: "altra_impresa_idoneita" };
        mappingWarnings.push(
          `Idoneità rilasciata per ${employer.altra}: il lavoratore non risulta dipendente dell'impresa selezionata. Idoneità NON applicata.`
        );
      } else {
        fields = idoneitaIso ? { idoneita: idoneitaIso } : {};
        if (employer.stessa) {
          fields.datore = employer.emp;
          fields.appartenenza = "verificata_idoneita";
        }
      }
      const nomi = Array.isArray(extracted.lavoratori) ? extracted.lavoratori : [];
      if (nomi.length > 1) {
        // Un certificato per più lavoratori: stessa scadenza per ciascuno
        for (const nome of nomi) {
          const w = workerFromExtracted({ ...extracted, lavoratore: nome, codice_fiscale_lavoratore: null }, fields, {
            withQualifica: true,
          });
          if (w) updates.maestranze.push(w);
        }
      } else {
        const w = workerFromExtracted(extracted, fields, { withQualifica: true });
        if (w) updates.maestranze.push(w);
      }
      if (!employer.altra) updates.allegati["Idoneità sanitaria personale"] = true;
      break;
    }
    case "UNILAV": {
      const w = workerFromExtracted(extracted, {}, { withQualifica: true });
      if (!w) break;
      const isDistacco =
        /distacc/i.test(String(extracted.tipo_comunicazione || "")) || Boolean(extracted.distaccatario);
      const distaccatario = String(extracted.distaccatario || "").trim();
      if (
        isDistacco &&
        distaccatario &&
        meta.impresaNome &&
        impresaNamesReasonablyMatch(meta.impresaNome, distaccatario)
      ) {
        // Distacco verso questa impresa (art. 30 D.Lgs. 276/2003): il lavoratore opera per l'impresa
        w.datore = String(extracted.distaccante || employer.emp || "").trim();
        w.appartenenza = "distacco_unilav";
        const fine = normalizeDate(extracted.data_fine_distacco || extracted.data_fine_contratto || extracted.data_scadenza);
        if (fine) w.unilav = fine;
        else mappingWarnings.push("UNILAV di distacco: data di fine distacco non trovata.");
        mappingWarnings.push(
          `Lavoratore in distacco da ${w.datore || "altra impresa"}: serve l'idoneità del medico competente dell'impresa distaccataria.`
        );
      } else if (employer.altra) {
        // Il rapporto di lavoro è con un'altra impresa
        w.datore = employer.altra;
        w.appartenenza = "altra_impresa_unilav";
        mappingWarnings.push(
          `UNILAV di ${employer.altra}: il lavoratore non risulta dipendente dell'impresa selezionata.`
        );
      } else {
        const unilav = resolveUnilavFromExtracted(extracted, mappingWarnings);
        if (unilav) w.unilav = unilav;
        if (employer.stessa) {
          w.datore = employer.emp;
          w.appartenenza = "verificata_unilav";
        }
      }
      updates.maestranze.push(w);
      break;
    }
    case "CONSEGNA_DPI": {
      const w = workerFromExtracted(extracted, { dpi: true });
      if (w) updates.maestranze.push(w);
      updates.allegati["Verbali consegna DPI"] = true;
      break;
    }
    case "DVR": {
      if (extracted.documento_parziale === true) {
        mappingWarnings.push(
          "DVR: è stata caricata solo una parte (es. pagina delle firme). Allegato \"D.V.R. (integrale)\" non spuntato."
        );
      } else {
        updates.allegati["D.V.R. (integrale)"] = true;
      }
      break;
    }
    case "DICHIARAZIONE_ART14":
      updates.allegati["Dichiarazione art. 14 D.Lgs. 81/08"] = true;
      break;
    case "DOMA":
      updates.allegati["D.O.M.A."] = true;
      break;
    case "DICHIARAZIONE_ITP":
      updates.allegati["Dichiarazione ITP (All. XVII)"] = true;
      break;
    case "PATENTE_CREDITI":
      updates.allegati["Patente a crediti"] = true;
      break;
    case "PRESA_VISIONE_PSC":
      updates.allegati["Presa visione PSC del RLS"] = true;
      break;
    case "POLIZZA_RCT": {
      updates.allegati["Polizza RCT/RCO"] = true;
      if (scadenzaApp) {
        updates.allegatiScadenze["Polizza RCT/RCO"] = scadenzaApp;
      } else {
        mappingWarnings.push("Polizza RCT/RCO: data di scadenza non trovata, inserirla a mano.");
      }
      break;
    }
    case "DOCUMENTO_IDENTITA":
      mappingWarnings.push(
        "Documento d'identità: se è del legale rappresentante, spuntare a mano l'allegato \"C.I. legale rappresentante\"."
      );
      break;
    case "CORSO_DATORE_LAVORO": {
      updates.allegati["Formazione datore di lavoro"] = true;
      const ddl = resolveWorkerCourseFieldValue(extracted, "datoreLavoro", mappingWarnings);
      if (ddl) updates.allegatiScadenze["Formazione datore di lavoro"] = toAppDateFromIso(ddl);
      break;
    }
    case "LAVORI_QUOTA": {
      const quota = resolveWorkerCourseFieldValue(extracted, "quota", mappingWarnings);
      const w = workerFromExtracted(extracted, quota ? { quota } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "RLS": {
      updates.allegati["Nomina RLS e formazione"] = true;
      const rls = resolveWorkerCourseFieldValue(extracted, "rls", mappingWarnings);
      const w = workerFromExtracted(extracted, rls ? { rls } : { rls: true });
      if (w) updates.maestranze.push(w);
      mappingWarnings.push(
        "Documento RLS riconosciuto ma campo maestranza RLS non configurato."
      );
      break;
    }
    case "RSPP":
    case "ASPP": {
      if (type === "RSPP") {
        updates.allegati["Nomina RSPP e formazione"] = true;
        mappingWarnings.push('Allegato "Nomina RSPP e formazione": attestato presente, verificare anche la nomina.');
      }
      mappingWarnings.push(
        `${type}: documento riconosciuto; campo maestranza non configurato per aggiornamento automatico.`
      );
      break;
    }
    case "PREPOSTO": {
      const preposto = resolveWorkerCourseFieldValue(extracted, "preposto", mappingWarnings);
      const w = workerFromExtracted(extracted, preposto ? { preposto } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "ANTINCENDIO": {
      const antincendio = resolveAntincendioExpiryIso(extracted, mappingWarnings);
      const w = workerFromExtracted(extracted, antincendio ? { antincendio } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "PRIMO_SOCCORSO": {
      const ps = resolveWorkerCourseFieldValue(extracted, "ps", mappingWarnings);
      const w = workerFromExtracted(extracted, ps ? { ps } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "PONTEGGI": {
      const ponteggiatori = resolveWorkerCourseFieldValue(extracted, "ponteggiatori", mappingWarnings);
      const w = workerFromExtracted(extracted, ponteggiatori ? { ponteggiatori } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "MMT": {
      const mdt = resolveWorkerCourseFieldValue(extracted, "mdt", mappingWarnings);
      const w = workerFromExtracted(extracted, mdt ? { mdt } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "PLE": {
      const ple = resolveWorkerCourseFieldValue(extracted, "ple", mappingWarnings);
      const w = workerFromExtracted(extracted, ple ? { ple } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "GRU": {
      const gruista = resolveGruExpiryIso(extracted, mappingWarnings);
      const w = workerFromExtracted(extracted, gruista ? { gruista } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    case "SPAZI_CONFINATI": {
      const confinati = resolveWorkerCourseFieldValue(extracted, "confinati", mappingWarnings);
      const w = workerFromExtracted(extracted, confinati ? { confinati } : {});
      if (w) updates.maestranze.push(w);
      break;
    }
    default:
      break;
  }

  if (employer.altra && COMPANY_DOC_TYPES.has(type)) {
    const spuntati = Object.keys(updates.allegati);
    updates.allegati = {};
    updates.allegatiScadenze = {};
    updates.checklist = {};
    mappingWarnings.push(
      `Documento intestato a ${employer.altra}, non all'impresa selezionata${
        spuntati.length ? `: allegato "${spuntati.join('", "')}" non spuntato` : ""
      }.`
    );
  }

  return { updates, mappingWarnings };
}

export function mergeAiUpdates(aiUpdates = {}, mappedUpdates = {}) {
  const maestranze = [
    ...(Array.isArray(mappedUpdates.maestranze) ? mappedUpdates.maestranze : []),
    ...(Array.isArray(aiUpdates.maestranze) ? aiUpdates.maestranze : []),
  ];

  return {
    checklist: { ...mappedUpdates.checklist, ...aiUpdates.checklist },
    checkRefs: { ...(mappedUpdates.checkRefs || {}) },
    allegati: { ...mappedUpdates.allegati, ...aiUpdates.allegati },
    allegatiScadenze: { ...mappedUpdates.allegatiScadenze, ...aiUpdates.allegatiScadenze },
    maestranze: deduplicateWorkers([], maestranze),
  };
}

/** Analisi standard veloce: solo mapping lato codice, senza riferimenti pagina. */
export function buildFastFinalUpdates(aiPayload, meta = {}) {
  const originalType = aiPayload.document_type;
  const documentType = resolveDocumentTypeWithPriority(aiPayload, meta.fileName || "");
  const mappingWarnings = [];
  const originalUpper = String(originalType || "").toUpperCase();

  if (isNominaDocumentType(documentType)) {
    if (originalUpper && !originalUpper.startsWith("NOMINA_")) {
      mappingWarnings.push(
        `Documento riclassificato come ${documentType} (nomina/designazione, non attestato formativo).`
      );
    }
    mappingWarnings.push(...NOMINA_ANALYSIS_WARNINGS);
    const nominaEmployer = resolveEmployerMatch(aiPayload.extracted_data || {}, meta.impresaNome);
    const nominaAllegato = nominaEmployer.altra
      ? null
      : NOMINA_ALLEGATI[String(documentType || "").toUpperCase()];
    if (nominaEmployer.altra) {
      mappingWarnings.push(`Nomina intestata a ${nominaEmployer.altra}, non all'impresa selezionata: allegato non spuntato.`);
    }
    return {
      updates: {
        checklist: {},
        allegati: nominaAllegato ? { [nominaAllegato]: true } : {},
        allegatiScadenze: {},
        maestranze: [],
        checkRefs: {},
      },
      mappingWarnings,
      isNomina: true,
      documentType,
      analysisUi: NOMINA_ANALYSIS_UI,
    };
  }

  if (documentType === "PREPOSTO" && originalUpper && originalUpper !== "PREPOSTO") {
    mappingWarnings.push(
      "Documento riclassificato come PREPOSTO (priorità su formazione lavoratori)."
    );
  }
  if (
    documentType === "ANTINCENDIO" &&
    originalUpper &&
    originalUpper !== "ANTINCENDIO"
  ) {
    mappingWarnings.push(
      "Documento riclassificato come ANTINCENDIO (priorità su formazione lavoratori)."
    );
  }
  if (documentType === "GRU" && originalUpper && originalUpper !== "GRU") {
    mappingWarnings.push(
      "Documento riclassificato come GRU (priorità su formazione lavoratori)."
    );
  }

  if (!hasTypeHardEvidence(documentType, aiPayload, meta.fileName || "")) {
    mappingWarnings.push(
      "classificazione non sufficientemente certa"
    );
    return {
      updates: {
        checklist: {},
        allegati: {},
        allegatiScadenze: {},
        maestranze: [],
        checkRefs: {},
      },
      mappingWarnings,
      isNomina: false,
      documentType,
      analysisUi: null,
      blockedReason: "classificazione non sufficientemente certa",
    };
  }

  const { updates, mappingWarnings: mapWarnings } = mapExtractedToUpdates(
    documentType,
    aiPayload.extracted_data || {},
    { confidence: aiPayload.confidence ?? 0, impresaNome: meta.impresaNome || "" }
  );
  mappingWarnings.push(...mapWarnings);

  return {
    updates: {
      checklist: updates.checklist,
      allegati: updates.allegati,
      allegatiScadenze: updates.allegatiScadenze,
      maestranze: updates.maestranze,
      checkRefs: {},
    },
    mappingWarnings,
    isNomina: false,
    documentType,
    analysisUi: null,
    blockedReason: null,
  };
}

export function buildFinalUpdates(aiPayload) {
  const { updates: mapped, mappingWarnings } = mapExtractedToUpdates(
    aiPayload.document_type,
    aiPayload.extracted_data || {},
    { confidence: aiPayload.confidence ?? 0 }
  );
  const merged = mergeAiUpdates({}, mapped);
  const updates = enrichCheckRefsFromReferences(
    merged,
    {},
    aiPayload.document_type,
    []
  );
  return {
    updates,
    mappingWarnings,
    references: {},
    checklist_evidence: [],
  };
}

export function detectDocumentType(fileName = "") {
  const detected = resolveDocumentTypeWithPriority({}, fileName);
  if (!detected || detected === "ALTRO" || detected === "UNKNOWN") {
    return "DOCUMENTO_SCONOSCIUTO";
  }
  return detected;
}

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function resolveAllegatoKey(key) {
  if (key == null || key === "") return null;
  const keyStr = String(key);
  if (ALLEGATI_KEY_MAP[keyStr]) return ALLEGATI_KEY_MAP[keyStr];
  const found = ALLEGATI_CONFIG.find(a => a.key === keyStr);
  if (found) return found.key;
  const lower = safeLower(keyStr);
  const byAlias = ALLEGATI_CONFIG.find(a => {
    const allegatoKey = a?.key != null ? safeLower(a.key) : "";
    const sinonimi = a?.sinonimi != null ? safeLower(a.sinonimi) : "";
    // Confronto per sinonimo intero: "pos" non deve corrispondere a "dispositivi"
    const terms = sinonimi.split(",").map(t => t.trim()).filter(Boolean);
    return allegatoKey === lower || terms.includes(lower);
  });
  return byAlias?.key || null;
}

/**
 * Mock controllato: struttura definitiva senza OpenAI.
 */
export function buildMockAnalysis({ fileName, documentType, extractedOverrides = {} }) {
  const type = documentType && documentType !== "UNKNOWN" ? documentType : detectDocumentType(fileName);
  const scadenza = addDays(120);
  const oggi = addDays(0);
  const updates = {
    checklist: {},
    checkRefs: {},
    allegati: {},
    allegatiScadenze: {},
    maestranze: [],
  };
  const extracted_data = {
    file_name: fileName,
    document_type: type,
    ...extractedOverrides,
  };
  const warnings = [];

  switch (type) {
    case "DURC":
      updates.checklist.durc = "si";
      updates.allegati.durc = true;
      updates.allegatiScadenze.durc = scadenza;
      extracted_data.data_scadenza = scadenza;
      break;
    case "POS":
      warnings.push(...applyPosChecklistMapping(updates, 0.88));
      break;
    case "VISURA":
      updates.checklist.visura = "si";
      updates.allegati.visura = true;
      updates.allegatiScadenze.visura = addDays(180);
      extracted_data.data_scadenza = updates.allegatiScadenze.visura;
      break;
    case "FORMAZIONE_BASE":
      updates.maestranze.push({
        nome: extractedOverrides.nome || "Lavoratore Estratto",
        formazioneBase: true,
      });
      break;
    case "FORMAZIONE_SPECIFICA":
      updates.maestranze.push({
        nome: extractedOverrides.nome || "Lavoratore Estratto",
        formazioneSpec: extractedOverrides.formazioneSpec || "2026-01-01",
      });
      break;
    case "FORMAZIONE_BASE_SPECIFICA":
      updates.maestranze.push({
        nome: extractedOverrides.nome || "Lavoratore Estratto",
        formazioneBase: true,
        formazioneSpec: extractedOverrides.formazioneSpec || "2025-10-28",
      });
      break;
    case "IDONEITA":
      updates.maestranze.push({
        nome: extractedOverrides.nome || "Lavoratore Estratto",
        idoneita: scadenza,
      });
      extracted_data.data_scadenza = scadenza;
      break;
    case "UNILAV":
      updates.maestranze.push({
        nome: extractedOverrides.nome || "Lavoratore Estratto",
        unilav: extractedOverrides.unilav || "IND",
      });
      break;
    case "PREPOSTO":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", preposto: oggi });
      break;
    case "ANTINCENDIO":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", antincendio: oggi });
      break;
    case "PRIMO_SOCCORSO":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", ps: oggi });
      break;
    case "PONTEGGI":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", ponteggiatori: oggi });
      break;
    case "MMT":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", mdt: oggi });
      break;
    case "PLE":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", ple: oggi });
      break;
    case "GRU":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", gruista: oggi });
      break;
    case "SPAZI_CONFINATI":
      updates.maestranze.push({ nome: extractedOverrides.nome || "Lavoratore Estratto", confinati: oggi });
      break;
    default:
      warnings.push("Tipo documento non riconosciuto automaticamente; verifica i dati applicati.");
      break;
  }

  return {
    document_type: type,
    confidence: type === "UNKNOWN" ? 0.35 : 0.88,
    summary:
      type === "UNKNOWN"
        ? "Analisi mock completata. Tipo documento non classificato dal nome file."
        : `Analisi mock completata per documento ${type}.`,
    extracted_data,
    updates,
    warnings,
  };
}

function recordApplied(applied, section, key, value, meta = {}) {
  if (!applied[section]) applied[section] = {};
  if (meta.previous !== undefined || meta.reason) {
    applied[section][key] = {
      previous: meta.previous,
      value,
      reason: meta.reason || "aggiornamento",
    };
  } else {
    applied[section][key] = value;
  }
}

function recordSkipped(skipped, section, key, existing, proposed, reason = "") {
  if (!skipped[section]) skipped[section] = {};
  skipped[section][key] = {
    existing,
    proposed,
    ...(reason ? { reason } : {}),
  };
}

function applyMaestranzaField({
  merged,
  existing,
  field,
  value,
  workerApplied,
  workerSkipped,
}) {
  if (field === "nome" || field === "codiceFiscale") return;

  if (field === "rls") {
    const hasFieldConfigured = Object.prototype.hasOwnProperty.call(existing, "rls");
    if (!hasFieldConfigured) {
      workerSkipped[field] = {
        existing: existing[field],
        proposed: value,
        reason: "campo maestranza RLS non configurato",
      };
      return;
    }
  }

  if (field === "datore" || field === "appartenenza") {
    if (isFieldEmpty(value) || existing[field] === value) return;
    merged[field] = value;
    workerApplied[field] = { previous: existing[field], value, reason: "rapporto di lavoro" };
    return;
  }

  if (MAESTRANZA_BOOLEAN_FIELDS.has(field)) {
    if (!shouldUpdateBooleanMaestranzaField(existing[field], value)) {
      if (!isFieldEmpty(value)) {
        workerSkipped[field] = {
          existing: existing[field],
          proposed: value,
          reason: "valore già presente",
        };
      }
      return;
    }
    merged[field] = true;
    workerApplied[field] = {
      previous: existing[field],
      value: true,
      reason: "flag attivo",
    };
    return;
  }

  if (field === "qualifica") {
    if (isFormationLikeQualifica(value)) {
      workerSkipped[field] = {
        existing: existing.qualifica,
        proposed: value,
        reason: "qualifica non valida da formazione",
      };
      return;
    }
    if (!isFieldEmpty(existing.qualifica)) {
      if (shouldCorrectQualificaOcr(existing.qualifica, value)) {
        merged.qualifica = value;
        workerApplied.qualifica = {
          previous: existing.qualifica,
          value,
          reason: "correzione OCR qualifica",
        };
        return;
      }
      workerSkipped[field] = {
        existing: existing.qualifica,
        proposed: value,
        reason: "valore esistente più recente",
      };
      return;
    }
    if (isFieldEmpty(value)) return;
    merged.qualifica = value;
    workerApplied.qualifica = {
      previous: existing.qualifica,
      value,
      reason: "campo vuoto",
    };
    return;
  }

  if (!MAESTRANZA_EXPIRING_FIELDS.has(field)) return;

  if (isFieldEmpty(value)) {
    workerSkipped[field] = {
      existing: existing[field],
      proposed: value,
      reason: "dato nuovo non disponibile o non attendibile",
    };
    return;
  }

  if (!shouldUpdateExpiringField(existing[field], value, field)) {
    workerSkipped[field] = {
      existing: existing[field],
      proposed: value,
      reason: isFieldEmpty(existing[field])
        ? "dato nuovo non disponibile o non attendibile"
        : "valore esistente più recente",
    };
    return;
  }

  const previous = merged[field];
  merged[field] = value;
  workerApplied[field] = {
    previous,
    value,
    reason: isFieldEmpty(existing[field]) ? "campo vuoto" : "scadenza più recente",
  };
}

function normalizeQualificaForCompare(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function shouldCorrectQualificaOcr(existingValue, proposedValue) {
  const ex = normalizeQualificaForCompare(existingValue);
  const pr = normalizeQualificaForCompare(proposedValue);
  if (!ex || !pr || ex === pr) return false;
  if (pr.length < ex.length) return false;
  if (!/operaio|edile|manovale/.test(pr)) return false;
  const score = nameSimilarity(ex, pr);
  return score >= 0.8;
}

/**
 * Applica aggiornamenti AI: per le scadenze mantiene sempre il dato più recente.
 */
export function applyAiUpdates(current = {}, updates = {}, options = {}) {
  const { fileName = "", documentType = "" } = options;
  const isIdoneitaDoc = String(documentType || "").toUpperCase() === "IDONEITA";

  const checks = { ...(current.checks || {}) };
  const checkRefs = { ...(current.checkRefs || {}) };
  const allegati = { ...(current.allegati || {}) };
  const allegatiScadenze = { ...(current.allegatiScadenze || {}) };
  let maestranze = [...(current.maestranze || [])];

  const applied_changes = {};
  const skipped_changes = {};
  const warnings = [];
  let debug_worker_match = null;
  let idoneitaMatchScore = 0;

  for (const [key, value] of Object.entries(updates.checklist || {})) {
    if (value == null || value === "") continue;
    if (isChecklistEmpty(checks[key])) {
      checks[key] = value;
      recordApplied(applied_changes, "checklist", key, value);
    } else {
      recordSkipped(skipped_changes, "checklist", key, checks[key], value);
    }
  }

  for (const [key, value] of Object.entries(updates.checkRefs || {})) {
    const formatted = normalizeAppliedPageRef(value);
    if (!formatted) continue;
    if (isFieldEmpty(checkRefs[key])) {
      checkRefs[key] = formatted;
      recordApplied(applied_changes, "checkRefs", key, formatted);
    } else {
      recordSkipped(skipped_changes, "checkRefs", key, checkRefs[key], formatted);
    }
  }

  for (const [rawKey, value] of Object.entries(updates.allegati || {})) {
    if (!value) continue;
    const key = resolveAllegatoKey(rawKey) || rawKey;
    if (!key) continue;
    if (isFieldEmpty(allegati[key])) {
      allegati[key] = true;
      recordApplied(applied_changes, "allegati", key, true);
    } else {
      recordSkipped(skipped_changes, "allegati", key, allegati[key], true);
    }
  }

  for (const [rawKey, value] of Object.entries(updates.allegatiScadenze || {})) {
    if (isFieldEmpty(value)) continue;
    const key = resolveAllegatoKey(rawKey) || rawKey;
    if (!key) continue;
    const previous = allegatiScadenze[key];
    if (shouldUpdateExpiringField(previous, value, key)) {
      allegatiScadenze[key] = value;
      recordApplied(applied_changes, "allegatiScadenze", key, value, {
        previous,
        reason: isFieldEmpty(previous) ? "campo vuoto" : "scadenza più recente",
      });
    } else {
      recordSkipped(
        skipped_changes,
        "allegatiScadenze",
        key,
        previous,
        value,
        isFieldEmpty(previous)
          ? "dato nuovo non disponibile o non attendibile"
          : "valore esistente più recente"
      );
    }
  }

  for (const incoming of updates.maestranze || []) {
    if (!incoming?.nome?.trim()) continue;

    let incomingWorker = { ...incoming, nome: normalizeWorkerName(incoming.nome) };
    if (
      incomingWorker.qualifica &&
      isFormationLikeQualifica(incomingWorker.qualifica)
    ) {
      delete incomingWorker.qualifica;
    }

    if (isIdoneitaDoc) {
      incomingWorker = pickIdoneitaIncomingFields(incomingWorker);
    }

    let idx = -1;
    let ambiguous = false;

    if (isIdoneitaDoc) {
      const healthMatch = findExistingWorkerForHealthCertificate(incomingWorker, maestranze);
      debug_worker_match = healthMatch.debug;
      idoneitaMatchScore = healthMatch.bestScore || 0;
      ambiguous = healthMatch.ambiguous;
      idx = healthMatch.index;

      if (ambiguous) {
        warnings.push("Maestranza ambigua per idoneità sanitaria.");
        if (!skipped_changes.maestranze) skipped_changes.maestranze = [];
        skipped_changes.maestranze.push({
          nome: incomingWorker.nome,
          fields: {},
          reason: "maestranza ambigua per idoneità sanitaria",
        });
        continue;
      }

      if (idx < 0 && !healthMatch.allowCreate) {
        warnings.push(
          "Idoneità sanitaria: nome lavoratore non abbastanza attendibile per creare nuova maestranza."
        );
        if (!skipped_changes.maestranze) skipped_changes.maestranze = [];
        skipped_changes.maestranze.push({
          nome: incomingWorker.nome,
          fields: incomingWorker,
          reason: "match non univoco, nuova maestranza non creata",
        });
        continue;
      }
    } else {
      const match = findMaestranzaIndex(maestranze, incomingWorker);
      idx = match.index;
      ambiguous = match.ambiguous;
      if (ambiguous) {
        warnings.push(`maestranza ambigua: ${incomingWorker.nome}`);
        if (!skipped_changes.maestranze) skipped_changes.maestranze = [];
        skipped_changes.maestranze.push({
          nome: incomingWorker.nome,
          fields: {},
          reason: "maestranza ambigua",
        });
        continue;
      }
    }

    if (idx >= 0) {
      const existing = { ...maestranze[idx] };
      const merged = { ...existing };
      const nomeNorm = normalizeWorkerName(merged.nome);
      if (nomeNorm && merged.nome !== nomeNorm) {
        merged.nome = nomeNorm;
      }
      if (isIdoneitaDoc && idx >= 0 && existing.nome) {
        incomingWorker.nome = normalizeWorkerName(existing.nome);
      }
      if (incomingWorker.codiceFiscale && !merged.codiceFiscale) {
        merged.codiceFiscale = incomingWorker.codiceFiscale;
      }
      const workerApplied = {};
      const workerSkipped = {};
      if (nomeNorm && existing.nome !== nomeNorm) {
        workerApplied.nome = {
          previous: existing.nome,
          value: nomeNorm,
          reason: "normalizzazione nominativo",
        };
      }
      // L'UNILAV prevale sull'idoneità per stabilire il datore di lavoro
      if (
        String(incomingWorker.appartenenza || "").endsWith("_idoneita") &&
        String(existing.appartenenza || "").endsWith("_unilav")
      ) {
        delete incomingWorker.appartenenza;
        delete incomingWorker.datore;
      }
      for (const [field, value] of Object.entries(incomingWorker)) {
        applyMaestranzaField({
          merged,
          existing,
          field,
          value,
          workerApplied,
          workerSkipped,
        });
      }
      maestranze[idx] = merged;
      if (Object.keys(workerApplied).length) {
        if (!applied_changes.maestranze) applied_changes.maestranze = [];
        applied_changes.maestranze.push({ nome: merged.nome, fields: workerApplied });
      }
      if (Object.keys(workerSkipped).length) {
        if (!skipped_changes.maestranze) skipped_changes.maestranze = [];
        skipped_changes.maestranze.push({ nome: merged.nome, fields: workerSkipped });
      }
    } else {
      const nuova = { ...incomingWorker };
      if (nuova.qualifica && isFormationLikeQualifica(nuova.qualifica)) {
        delete nuova.qualifica;
      }
      maestranze.push(nuova);
      if (!applied_changes.maestranze) applied_changes.maestranze = [];
      applied_changes.maestranze.push({
        nome: nuova.nome,
        created: true,
        fields: { ...nuova },
        reason: "nuova maestranza",
      });
    }
  }

  return {
    checks,
    checkRefs,
    allegati,
    allegatiScadenze,
    maestranze,
    applied_changes,
    skipped_changes,
    warnings,
    debug_worker_match,
  };
}

export function formatAppliedSummary(applied_changes = {}, options = {}) {
  if (options.isNomina) {
    return [NOMINA_ANALYSIS_UI.appliedSummary];
  }
  const lines = [];
  for (const [k, v] of Object.entries(applied_changes.checklist || {})) {
    const text = formatChangeValueForUi(v);
    if (text != null) lines.push(`Checklist: ${k} → ${text}`);
  }
  for (const [k, v] of Object.entries(applied_changes.checkRefs || {})) {
    const text = formatChangeValueForUi(v);
    if (text != null) lines.push(`Rif. pag. ${k}: ${text}`);
  }
  for (const [k] of Object.entries(applied_changes.allegati || {})) {
    lines.push(`Allegato presente: ${k}`);
  }
  for (const [k, v] of Object.entries(applied_changes.allegatiScadenze || {})) {
    const text = formatChangeValueForUi(v);
    if (text != null) lines.push(`Scadenza allegato ${k}: ${text}`);
  }
  for (const m of applied_changes.maestranze || []) {
    if (m.created) lines.push(`Nuova maestranza: ${m.nome}`);
    else lines.push(`Maestranza aggiornata: ${m.nome}`);
  }
  return lines;
}

export function formatSkippedSummary(skipped_changes = {}, options = {}) {
  if (options.isNomina && skipped_changes.document) {
    return [
      `Documento: ${skipped_changes.document.reason || "nomina/designazione"}`,
    ];
  }
  const lines = [];
  for (const [k, v] of Object.entries(skipped_changes.checklist || {})) {
    const existing = formatChangeValueForUi(v?.existing ?? v);
    if (existing != null) lines.push(`Checklist ${k}: già "${existing}"`);
  }
  for (const [k, v] of Object.entries(skipped_changes.checkRefs || {})) {
    const existing = formatChangeValueForUi(v?.existing ?? v);
    if (existing != null) lines.push(`Rif. pag. ${k}: già "${existing}"`);
  }
  for (const [k, v] of Object.entries(skipped_changes.allegati || {})) {
    lines.push(`Allegato ${k}: già presente`);
  }
  for (const [k, v] of Object.entries(skipped_changes.allegatiScadenze || {})) {
    const existing = formatChangeValueForUi(v?.existing ?? v);
    if (existing != null) lines.push(`Scadenza ${k}: già "${existing}"`);
  }
  for (const m of skipped_changes.maestranze || []) {
    const fields = Object.keys(m.fields || {}).join(", ");
    lines.push(`Maestranza ${m.nome}: campi già compilati (${fields})`);
  }
  return lines;
}

/** Valore leggibile per UI modale analisi (mai [object Object]). */
export function formatChangeValueForUi(raw) {
  if (raw == null || raw === "") return null;

  if (typeof raw === "string") {
    const t = raw.trim();
    if (!t) return null;
    return formatDateLikeForUi(t) || t;
  }

  if (typeof raw === "number" || typeof raw === "boolean") {
    return String(raw);
  }

  if (typeof raw === "object") {
    const candidate =
      raw.value ??
      raw.date ??
      raw.scadenza ??
      raw.data_scadenza ??
      raw.label ??
      raw.text;
    if (candidate != null && candidate !== raw) {
      return formatChangeValueForUi(candidate);
    }
    return null;
  }

  return null;
}

function formatDateLikeForUi(value) {
  const t = String(value || "").trim();
  if (!t) return null;

  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const day = String(parseInt(iso[3], 10)).padStart(2, "0");
    const month = String(parseInt(iso[2], 10)).padStart(2, "0");
    return `${day}/${month}/${iso[1]}`;
  }

  const slash = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (slash) {
    const day = String(parseInt(slash[1], 10)).padStart(2, "0");
    const month = String(parseInt(slash[2], 10)).padStart(2, "0");
    const year = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    return `${day}/${month}/${year}`;
  }

  return null;
}
