// @ts-nocheck
/** Utilità testo documento (browser + server). Nessuna dipendenza Node-only. */

export const MIN_USEFUL_TEXT_CHARS = 300;
export const MAX_AI_TEXT_CHARS = 12000;

const PAGE_MARKER_RE = /---\s*PAGINA\s+\d+\s*---/i;

/** True se il testo include marcatori di pagina (estrazione PDF per pagina). */
export function documentTextHasPageMarkers(text = "") {
  return PAGE_MARKER_RE.test(String(text || ""));
}

/**
 * Testo per riferimenti pagina POS: solo pageTexts, mai extractedText troncato.
 */
export function buildPosReferenceDocumentText(
  options: {
    pageTexts?: { page: number; text: string }[];
    maxChars?: number;
  } = {}
) {
  const maxChars = options.maxChars ?? 50000;
  const pageTexts = Array.isArray(options.pageTexts) ? options.pageTexts : [];

  if (!pageTexts.length) return "";

  let out = "";
  for (const entry of pageTexts) {
    const page = Number(entry?.page);
    if (!Number.isFinite(page) || page <= 0) continue;
    const text = String(entry?.text || "").trim();
    if (!text) continue;
    const block = `--- PAGINA ${page} ---\n${text}\n\n`;
    if (out.length + block.length > maxChars) break;
    out += block;
  }

  return out.trim();
}

function normalizeForMatch(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function countUsefulChars(text) {
  return String(text || "").replace(/\s+/g, "").length;
}

export function isTextSufficient(text, minChars = MIN_USEFUL_TEXT_CHARS) {
  return countUsefulChars(text) >= minChars;
}

/** Pulisce e limita il testo prima dell'invio all'AI. */
export function cleanDocumentText(rawText, maxChars = MAX_AI_TEXT_CHARS) {
  let text = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!text) return "";

  const lines = text.split("\n");
  const counts = new Map();
  for (const line of lines) {
    const key = line.trim();
    if (key.length < 4) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const repeated = new Set(
    [...counts.entries()].filter(([, n]) => n >= 4).map(([line]) => line)
  );

  if (repeated.size) {
    text = lines
      .filter(line => !repeated.has(line.trim()))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  if (text.length > maxChars) {
    text = `${text.slice(0, maxChars)}\n[...testo troncato...]`;
  }

  return text;
}

/** Indizi non vincolanti da nome file e prime righe di testo. */
export function buildDocumentHints(fileName = "", text = "") {
  const sample = normalizeForMatch(`${fileName}\n${String(text).slice(0, 2500)}`);
  const hints = [];

  if (/durc|regolarita\s+contributiva|documento\s+unico/.test(sample)) {
    hints.push("DURC");
  }
  const isOtherCompanyDoc =
    /idoneita\s+tecnico[\s-]*professionale|allegato\s+xvii|\bdvr\b|valutazione\s+dei\s+rischi|presa\s+visione/.test(
      sample
    );
  if (/piano\s+operativo\s+di\s+sicurezza/.test(sample) || (!isOtherCompanyDoc && /\bpos\b/.test(sample))) {
    hints.push("POS");
  }
  if (/\bdvr\b|documento\s+(di\s+)?valutazione\s+(dei\s+)?rischi/.test(sample)) hints.push("DVR");
  if (/idoneita\s+tecnico[\s-]*professionale|allegato\s+xvii/.test(sample)) hints.push("DICHIARAZIONE_ITP");
  if (/art(icolo)?\.?\s*14\b.{0,80}(sospension|provvediment)/.test(sample)) hints.push("DICHIARAZIONE_ART14");
  if (/\bdoma\b|organico\s+medio\s+annuo/.test(sample)) hints.push("DOMA");
  if (/patente\s+(a\s+)?(crediti|punti)/.test(sample)) hints.push("PATENTE_CREDITI");
  if (/\brct\b|\brco\b|responsabilita\s+civile|polizza/.test(sample)) hints.push("POLIZZA_RCT");
  if (/presa\s+visione.{0,80}(\bpsc\b|piano\s+di\s+sicurezza\s+e\s+coordinamento)/.test(sample)) {
    hints.push("PRESA_VISIONE_PSC");
  }
  if (/carta\s+d.?identita|documento\s+d.?identita|passaporto/.test(sample)) hints.push("DOCUMENTO_IDENTITA");
  if (/lavori\s+in\s+quota|anticaduta|dpi\s+(di\s+)?(iii|3|terza)/.test(sample)) hints.push("LAVORI_QUOTA");
  if (/(formazione|corso|aggiornamento).{0,20}datori?\s+di\s+lavoro/.test(sample)) hints.push("CORSO_DATORE_LAVORO");
  if (/visura|camerale|cciaa|camera\s+di\s+commercio/.test(sample)) {
    hints.push("VISURA");
  }
  if (/unilav/.test(sample)) {
    hints.push("UNILAV");
  }
  if (/idoneit|giudizio\s+di\s+idoneita|idoneita\s+sanitaria/.test(sample)) {
    hints.push("IDONEITA");
  }
  const isTrainingAttest =
    /attestato|corso\s+di|programma\s+didattico|verifica\s+finale|soggetto\s+formatore|\b\d{1,3}\s*ore\b/.test(
      sample
    );
  const isNomina =
    /nomina|designazione|incarico|incaricat[oa]|designat[oa]|conferimento\s+incarico|per\s+accettazione/.test(
      sample
    );

  if (isNomina && !isTrainingAttest) {
    if (/primo\s+soccorso|pronto\s+soccorso|\bps\b/.test(sample)) {
      hints.push("NOMINA_PRIMO_SOCCORSO");
    } else if (/antincendio|prevenzione\s+incendi/.test(sample)) {
      hints.push("NOMINA_ANTINCENDIO");
    } else if (/preposto/.test(sample)) {
      hints.push("NOMINA_PREPOSTO");
    } else if (/\brls\b/.test(sample)) {
      hints.push("NOMINA_RLS");
    } else if (/\brspp\b/.test(sample)) {
      hints.push("NOMINA_RSPP");
    } else if (/\baspp\b/.test(sample)) {
      hints.push("NOMINA_ASPP");
    } else if (/medico\s+competente/.test(sample)) {
      hints.push("NOMINA_MEDICO_COMPETENTE");
    } else {
      hints.push("NOMINA_GENERICA_SICUREZZA");
    }
  } else if (
    /preposto|preposti|organizzazione\s+(di\s+)?cantiere\s+(per\s+)?preposti|formazione\s+preposto|aggiornamento\s+preposto/.test(
      sample
    )
  ) {
    hints.push("PREPOSTO");
  } else if (
    /antincendio|prevenzione\s+incendi|lotta\s+antincendio|addett[oa]?\s+(alla\s+)?antincendio|gestione\s+(delle\s+)?emergenze/.test(
      sample
    )
  ) {
    hints.push("ANTINCENDIO");
  } else if (
    /\bgru\b|gruista|gru\s+a\s+torre|gru\s+mobile|conduzione\s+di\s+gru|addett[oi].*gru|operatore\s+gru|abilitazione\s+gru|rotazione\s+in\s+(basso|alto)|art\.\s*73/.test(
      sample
    )
  ) {
    hints.push("GRU");
  } else if (
    /rischio\s+(alto|medio|basso|elevato)|lavoratori.*\b(8|12|16)\s*ore|formazione\s+lavoratori\s+complet|modulo\s+generale.*modulo\s+specifico|generale\s+e\s+specifica/.test(
      sample
    )
  ) {
    hints.push("FORMAZIONE_BASE_SPECIFICA");
  } else if (/formazione\s+specifica|modulo\s+specifico|rischio\s+specifico/.test(sample)) {
    hints.push("FORMAZIONE_SPECIFICA");
  } else if (/formazione\s+generale|modulo\s+generale|\b4\s*ore\b/.test(sample)) {
    hints.push("FORMAZIONE_BASE");
  } else if (/formazione|attestato|corso/.test(sample)) {
    hints.push("FORMAZIONE_BASE");
  }
  if (/primo\s+soccorso|pronto\s+soccorso/.test(sample)) {
    hints.push("PRIMO_SOCCORSO");
  }
  if (/pontegg/.test(sample)) {
    hints.push("PONTEGGI");
  }
  if (/\bmmt\b|\bmdt\b/.test(sample)) {
    hints.push("MMT");
  }
  if (/\bple\b/.test(sample)) {
    hints.push("PLE");
  }
  if (/spazi\s+confinat|confinat/.test(sample)) {
    hints.push("SPAZI_CONFINATI");
  }

  return [...new Set(hints)];
}

export function isPdfMimeOrName(mimeType, fileName) {
  const mime = String(mimeType || "").toLowerCase();
  const name = String(fileName || "").toLowerCase();
  return mime === "application/pdf" || mime.includes("pdf") || name.endsWith(".pdf");
}

export function isImageMime(mimeType) {
  return String(mimeType || "").toLowerCase().startsWith("image/");
}
