/**
 * Verifica incrociata delle figure della sicurezza dell'impresa (datore di lavoro, RSPP,
 * medico competente, RLS) tra POS, DVR, visura/dichiarazioni, nomine, attestati e idoneità,
 * più il rapporto di lavoro delle maestranze (dipendenti di altra impresa, distacco).
 * Tutto in codice: nessuna chiamata AI. Ogni incongruenza diventa un rilievo del verbale.
 */
import type { Gravita, VoceVerifica } from "@/lib/posVerification";

export type FiguraKey = "datore_lavoro" | "rspp" | "medico_competente" | "rls";
export type FigurePos = Partial<Record<FiguraKey, { nome?: string | null; pagina?: number | null } | null>>;

export type AnalisiDoc = {
  document_type: string;
  extracted_data: Record<string, unknown>;
  created_at?: string;
};

export type MaestranzaLite = {
  nome: string;
  idoneita?: string;
  unilav?: string;
  datore?: string;
  appartenenza?: string;
};

export type RigaIncrocio = {
  figura: FiguraKey;
  label: string;
  pos: string;
  dvr: string;
  nomina: string;
  formazione: string;
  esito: "coerente" | "incongruente" | "incompleto";
};

export type VoceIncrocio = VoceVerifica & { label: string; incrocio: true };

export type RisultatoIncroci = { righe: RigaIncrocio[]; rilievi: VoceIncrocio[]; avvisi: string[] };

export const FIGURE: { key: FiguraKey; label: string }[] = [
  { key: "datore_lavoro", label: "Datore di lavoro" },
  { key: "rspp", label: "RSPP" },
  { key: "medico_competente", label: "Medico competente" },
  { key: "rls", label: "RLS" },
];

const TITOLI = new Set([
  "DOTT", "DOTTOR", "DOTTORE", "DOTTORESSA", "DOTT.SSA", "DR", "DRSSA", "ING", "GEOM", "ARCH",
  "SIG", "SIGRA", "SIGNOR", "SIGNORA", "PROF", "AVV", "RAG", "PER", "IND", "MED",
]);

function tokens(nome: unknown): string[] {
  return String(nome ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z' ]+/g, " ")
    .split(/\s+/)
    .map(t => t.replace(/'/g, ""))
    .filter(t => t.length > 1 && !TITOLI.has(t));
}

/** Stessa persona: tutti i token del nome più corto compaiono nell'altro (ordine libero). */
export function stessaPersona(a: unknown, b: unknown): boolean {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  const [corto, lungo] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  const set = new Set(lungo);
  const comuni = corto.filter(t => set.has(t)).length;
  if (corto.length === 1) return comuni === 1;
  return comuni >= 2 || comuni === corto.length;
}

function str(v: unknown) {
  const s = String(v ?? "").trim();
  return s && s.toLowerCase() !== "null" ? s : "";
}

function figuraDi(doc: AnalisiDoc, key: FiguraKey) {
  const fig = (doc.extracted_data?.figure || {}) as Record<string, unknown>;
  return str(fig[key]);
}

function dataDoc(doc: AnalisiDoc): string | null {
  const e = doc.extracted_data || {};
  const d = str(e.data_fine) || str(e.data_erogazione) || str(e.data_emissione) || str(e.data_documento);
  return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null;
}

function dataIt(iso: string | null | undefined) {
  if (!iso) return "—";
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso);
}

function addAnni(iso: string, anni: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setFullYear(d.getFullYear() + anni);
  return d.toISOString().slice(0, 10);
}

function addMesi(iso: string, mesi: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setMonth(d.getMonth() + mesi);
  return d.toISOString().slice(0, 10);
}

/** Raggruppa i nominativi per persona: più di un gruppo = incongruenza. */
function persone(fonti: { fonte: string; nome: string }[]) {
  const gruppi: { nome: string; fonti: string[] }[] = [];
  for (const f of fonti) {
    if (!f.nome) continue;
    const g = gruppi.find(x => stessaPersona(x.nome, f.nome));
    if (g) g.fonti.push(f.fonte);
    else gruppi.push({ nome: f.nome, fonti: [f.fonte] });
  }
  return gruppi;
}

const NOMINA_TIPO: Partial<Record<FiguraKey, string>> = {
  rspp: "NOMINA_RSPP",
  medico_competente: "NOMINA_MEDICO_COMPETENTE",
  rls: "NOMINA_RLS",
};

const RIF: Record<FiguraKey, string> = {
  datore_lavoro: "Art. 2, c. 1, lett. b) e art. 37, c. 7 D.Lgs. 81/08; Accordo Stato-Regioni 17/04/2025",
  rspp: "Artt. 17, 31, 32 e 34 D.Lgs. 81/08; Accordo Stato-Regioni 17/04/2025",
  medico_competente: "Art. 18, c. 1, lett. a), artt. 25 e 41 D.Lgs. 81/08",
  rls: "Artt. 47, 50 e 37, cc. 10-11 D.Lgs. 81/08",
};

export function verificaIncrociata(params: {
  impresaNome: string;
  figurePos: FigurePos | null | undefined;
  analisi: AnalisiDoc[];
  maestranze: MaestranzaLite[];
  dataVerifica: string; // YYYY-MM-DD
}): RisultatoIncroci {
  const { figurePos, analisi, maestranze, dataVerifica } = params;
  const rilievi: VoceIncrocio[] = [];
  const righe: RigaIncrocio[] = [];
  const avvisi: string[] = [];
  const tipo = (d: AnalisiDoc) => String(d.document_type || "").toUpperCase();
  const docs = (...tipi: string[]) => analisi.filter(d => tipi.includes(tipo(d)));
  const altraImpresa = (d: AnalisiDoc) => {
    const emp = str(d.extracted_data?.impresa) || str(d.extracted_data?.ditta);
    if (!emp || !params.impresaNome) return false;
    const a = tokens(emp).filter(t => !["SRL", "SPA", "SNC", "SAS", "SRLS", "SOC", "COOP"].includes(t));
    const b = tokens(params.impresaNome).filter(t => !["SRL", "SPA", "SNC", "SAS", "SRLS", "SOC", "COOP"].includes(t));
    return !a.some(t => b.includes(t));
  };

  const add = (r: Omit<VoceIncrocio, "id" | "esito" | "evidenze" | "motivazione" | "incrocio" | "nota_validatore" | "nota_asl"> & { motivazione?: string }) => {
    rilievi.push({
      id: `x${rilievi.length + 1}`,
      esito: "non_idoneo",
      evidenze: [],
      motivazione: r.motivazione || r.rilievo || "",
      incrocio: true,
      ...r,
    } as VoceIncrocio);
  };

  const dvrDocs = docs("DVR");
  const nomeDvr = (k: FiguraKey) => dvrDocs.map(d => figuraDi(d, k)).find(Boolean) || "";
  if (!dvrDocs.some(d => FIGURE.some(f => figuraDi(d, f.key)))) {
    avvisi.push("DVR: nessun nominativo leggibile (DVR non caricato o senza la pagina delle firme): confronto con il DVR non eseguito.");
  }

  const nomeDatore =
    str(figurePos?.datore_lavoro?.nome) ||
    docs("VISURA", "DICHIARAZIONE_ART14", "DICHIARAZIONE_ITP", "DOMA", "DURC").map(d => figuraDi(d, "datore_lavoro")).find(Boolean) ||
    nomeDvr("datore_lavoro");

  for (const f of FIGURE) {
    const k = f.key;
    const pos = str(figurePos?.[k]?.nome);
    const paginaPos = figurePos?.[k]?.pagina;
    const dvr = nomeDvr(k);
    const fonti: { fonte: string; nome: string }[] = [];
    if (pos) fonti.push({ fonte: `POS${paginaPos ? ` (pag. ${paginaPos})` : ""}`, nome: pos });
    if (dvr) fonti.push({ fonte: "DVR", nome: dvr });

    // Nomina (RSPP, MC, RLS) o visura/dichiarazioni (datore di lavoro)
    let nomina = "";
    let nominaFonte = "";
    if (k === "datore_lavoro") {
      const vis = docs("VISURA").map(d => figuraDi(d, "datore_lavoro")).find(Boolean);
      const dich = docs("DICHIARAZIONE_ART14", "DICHIARAZIONE_ITP", "DOMA").map(d => figuraDi(d, "datore_lavoro")).find(Boolean);
      nomina = vis || dich || "";
      nominaFonte = vis ? "Visura camerale" : dich ? "Dichiarazioni dell'impresa" : "";
    } else {
      const nd = docs(NOMINA_TIPO[k]!).filter(d => !altraImpresa(d));
      const n = nd
        .map(d => figuraDi(d, k) || str(d.extracted_data?.lavoratore) || str(d.extracted_data?.medico))
        .find(Boolean);
      nomina = n || "";
      nominaFonte = n ? (k === "rls" ? "Verbale di elezione/nomina" : "Nomina") : "";
    }
    if (nomina) fonti.push({ fonte: nominaFonte, nome: nomina });

    // Per la formazione conta la persona formalmente nominata; in mancanza quella del POS
    const riferito = nomina || pos || dvr;
    const rlst = k === "rls" && /\bRLST\b|territorial/i.test(`${pos} ${dvr} ${nomina}`);
    const gruppi = persone(fonti);
    let esito: RigaIncrocio["esito"] = "coerente";
    let formazione = "—";

    if (gruppi.length > 1) {
      esito = "incongruente";
      add({
        label: `${f.label}: nominativi non coerenti tra i documenti`,
        gravita: "da_integrare",
        rilievo: `${f.label} indicato in modo diverso: ${gruppi
          .map(g => `${g.nome} (${g.fonti.join(", ")})`)
          .join("; ")}.`,
        integrazione: `Chiarire chi ricopre il ruolo di ${f.label} e allineare POS, DVR e ${
          k === "datore_lavoro" ? "dati societari" : "nomina"
        }.`,
        riferimento: RIF[k],
      });
    }

    const rsppCoincideDatore = k === "rspp" && riferito && nomeDatore && stessaPersona(riferito, nomeDatore);

    if (k !== "datore_lavoro" && riferito && !nomina && !rsppCoincideDatore) {
      if (esito === "coerente") esito = "incompleto";
      add({
        label: `${f.label}: ${k === "rls" ? "verbale di elezione/designazione" : "nomina"} non presente`,
        gravita: "da_integrare",
        rilievo: `${f.label} indicato (${riferito}) ma tra i documenti dell'impresa non c'è ${
          k === "rls" ? "il verbale di elezione o designazione" : "la lettera di nomina"
        }.`,
        integrazione: `Trasmettere ${k === "rls" ? "il verbale di elezione/designazione del RLS (o l'indicazione del RLST)" : `la nomina del ${f.label} firmata per accettazione`}.`,
        riferimento: RIF[k],
      });
    }

    // Formazione
    if (riferito) {
      if (k === "rspp") {
        const att = docs("RSPP", "ASPP").filter(d => stessaPersona(d.extracted_data?.lavoratore, riferito));
        const testo = att
          .map(d => `${str(d.extracted_data?.corso)} ${str(d.extracted_data?.tipo_formazione)}`.toLowerCase())
          .join(" | ");
        const ultima = att.map(dataDoc).filter(Boolean).sort().pop() || null;
        if (!att.length) {
          if (esito === "coerente") esito = "incompleto";
          formazione = "Attestati non presenti";
          add({
            label: "RSPP: attestati di formazione non presenti",
            gravita: "da_integrare",
            rilievo: `Non risultano attestati di formazione dell'RSPP ${riferito}${rsppCoincideDatore ? " (datore di lavoro che svolge direttamente i compiti del SPP)" : ""}.`,
            integrazione: rsppCoincideDatore
              ? "Trasmettere l'attestato del corso per datore di lavoro-RSPP (art. 34) e degli aggiornamenti."
              : "Trasmettere gli attestati dei moduli A, B e C e degli aggiornamenti (40 ore nel quinquennio).",
            riferimento: RIF.rspp,
          });
        } else {
          const moduliMancanti = rsppCoincideDatore
            ? []
            : ["a", "b", "c"].filter(m => !new RegExp(`modulo\\s*${m}\\b`).test(testo));
          const scad = ultima ? addAnni(ultima, 5) : null;
          formazione = `Ultimo attestato ${dataIt(ultima)}${moduliMancanti.length ? `; moduli non trovati: ${moduliMancanti.join(", ").toUpperCase()}` : ""}`;
          if (moduliMancanti.length) {
            if (esito === "coerente") esito = "incompleto";
            add({
              label: "RSPP: moduli di formazione non documentati",
              gravita: "da_integrare",
              rilievo: `Tra gli attestati dell'RSPP ${riferito} non risultano i moduli ${moduliMancanti.join(", ").toUpperCase()}.`,
              integrazione: "Trasmettere gli attestati mancanti o indicare l'esonero applicabile (art. 32, c. 5).",
              riferimento: RIF.rspp,
            });
          }
          if (scad && scad < dataVerifica) {
            if (esito === "coerente") esito = "incompleto";
            add({
              label: "RSPP: aggiornamento quinquennale non documentato",
              gravita: "da_integrare",
              rilievo: `L'ultimo attestato dell'RSPP ${riferito} è del ${dataIt(ultima)}: nei cinque anni successivi non risulta l'aggiornamento.`,
              integrazione: "Trasmettere gli attestati di aggiornamento (RSPP: 40 ore nel quinquennio; datore di lavoro-RSPP: aggiornamento quinquennale).",
              riferimento: RIF.rspp,
            });
          }
        }
      }

      if (k === "rls" && rlst) {
        formazione = "RLST territoriale";
      } else if (k === "rls") {
        const att = docs("RLS").filter(d => stessaPersona(d.extracted_data?.lavoratore, riferito));
        const ultima = att.map(dataDoc).filter(Boolean).sort().pop() || null;
        if (!att.length) {
          if (esito === "coerente") esito = "incompleto";
          formazione = "Attestato non presente";
          add({
            label: "RLS: attestato di formazione non presente",
            gravita: "da_integrare",
            rilievo: `Non risulta l'attestato del corso RLS (32 ore) di ${riferito}.`,
            integrazione: "Trasmettere l'attestato del corso RLS e degli aggiornamenti annuali.",
            riferimento: RIF.rls,
          });
        } else {
          formazione = `Ultimo attestato ${dataIt(ultima)}`;
          if (ultima && addMesi(ultima, 13) < dataVerifica) {
            if (esito === "coerente") esito = "incompleto";
            add({
              label: "RLS: aggiornamento annuale non documentato",
              gravita: "da_integrare",
              rilievo: `L'ultimo attestato del RLS ${riferito} è del ${dataIt(ultima)}: non risulta l'aggiornamento annuale.`,
              integrazione:
                "Trasmettere l'attestato di aggiornamento (4 ore annue da 15 a 50 lavoratori, 8 ore oltre 50; sotto i 15 secondo il contratto collettivo).",
              riferimento: RIF.rls,
            });
          }
        }
      }

      if (k === "datore_lavoro") {
        const att = docs("CORSO_DATORE_LAVORO").filter(d => stessaPersona(d.extracted_data?.lavoratore, riferito) && !altraImpresa(d));
        const attRspp = docs("RSPP").filter(
          d => stessaPersona(d.extracted_data?.lavoratore, riferito) && /datore/i.test(`${str(d.extracted_data?.corso)}`)
        );
        if (att.length || attRspp.length) {
          const ultima = [...att, ...attRspp].map(dataDoc).filter(Boolean).sort().pop() || null;
          formazione = `${att.length ? "Corso datore di lavoro" : "Corso datore di lavoro-RSPP"} ${dataIt(ultima)}`;
        } else {
          formazione = "Corso non presente";
          const termine = "2027-05-24";
          if (esito === "coerente") esito = "incompleto";
          add({
            label: "Datore di lavoro: corso di formazione non presente",
            gravita: dataVerifica < termine ? "osservazione" : "da_integrare",
            rilievo: `Non risulta il corso per datore di lavoro (16 ore più 6 del modulo cantieri) di ${riferito}${
              dataVerifica < termine ? ", obbligatorio entro il 24/05/2027" : ""
            }.`,
            integrazione: "Trasmettere l'attestato del corso per datore di lavoro con il modulo aggiuntivo cantieri.",
            riferimento: RIF.datore_lavoro,
          });
        }
      }

      if (k === "medico_competente") {
        const idon = docs("IDONEITA").filter(d => !altraImpresa(d));
        const firmatari = idon.map(d => str(d.extracted_data?.medico)).filter(Boolean);
        const diversi = idon.filter(d => str(d.extracted_data?.medico) && !stessaPersona(d.extracted_data?.medico, riferito));
        formazione = firmatari.length ? `Idoneità firmate: ${[...new Set(firmatari)].join(", ")}` : "—";
        for (const d of diversi) {
          if (esito === "coerente") esito = "incongruente";
          const lav = Array.isArray(d.extracted_data?.lavoratori)
            ? (d.extracted_data.lavoratori as unknown[]).map(String).join(", ")
            : str(d.extracted_data?.lavoratore);
          add({
            label: "Idoneità firmata da un medico diverso dal medico competente nominato",
            gravita: "da_integrare",
            rilievo: `L'idoneità di ${lav || "un lavoratore"} è firmata da ${str(d.extracted_data?.medico)}, mentre il medico competente indicato è ${riferito}.`,
            integrazione: "Trasmettere l'idoneità rilasciata dal medico competente nominato dall'impresa.",
            riferimento: RIF.medico_competente,
          });
        }
      }
    } else {
      esito = "incompleto";
    }

    righe.push({
      figura: k,
      label: f.label,
      pos: pos ? `${pos}${paginaPos ? ` (pag. ${paginaPos})` : ""}` : "Non indicato",
      dvr: dvr || "—",
      nomina: nomina ? `${nomina} (${nominaFonte})` : "—",
      formazione,
      esito,
    });
  }

  // Rapporto di lavoro delle maestranze
  const altre = maestranze.filter(m => String(m.appartenenza || "").startsWith("altra_impresa"));
  if (altre.length) {
    const perDatore = new Map<string, string[]>();
    for (const m of altre) {
      const k = str(m.datore) || "altra impresa";
      perDatore.set(k, [...(perDatore.get(k) || []), m.nome]);
    }
    for (const [datore, nomi] of perDatore) {
      add({
        label: "Lavoratori di altra impresa senza UNILAV di distacco",
        gravita: "bloccante",
        rilievo: `${nomi.join(", ")} ${nomi.length === 1 ? "risulta dipendente" : "risultano dipendenti"} di ${datore} (da idoneità o UNILAV) e non risulta un UNILAV di distacco verso l'impresa.`,
        integrazione: "Trasmettere l'UNILAV di assunzione o di distacco, oppure escludere i lavoratori dall'elenco delle maestranze.",
        riferimento: "All. XV, punto 3.2.1, lett. a.7) D.Lgs. 81/08; art. 30 D.Lgs. 276/2003",
      });
    }
  }
  for (const m of maestranze.filter(x => x.appartenenza === "distacco_unilav")) {
    const fine = str(m.unilav);
    if (/^\d{4}-\d{2}-\d{2}/.test(fine) && fine.slice(0, 10) < dataVerifica) {
      add({
        label: "Distacco scaduto",
        gravita: "bloccante",
        rilievo: `Il distacco di ${m.nome} da ${str(m.datore) || "altra impresa"} è terminato il ${dataIt(fine)}.`,
        integrazione: "Trasmettere la proroga del distacco (UNILAV) o escludere il lavoratore.",
        riferimento: "Art. 30 D.Lgs. 276/2003; art. 3, c. 6 D.Lgs. 81/08",
      });
    }
    if (!str(m.idoneita)) {
      add({
        label: "Lavoratore in distacco senza idoneità del distaccatario",
        gravita: "da_integrare",
        rilievo: `${m.nome} è in distacco da ${str(m.datore) || "altra impresa"}: manca l'idoneità rilasciata dal medico competente dell'impresa distaccataria.`,
        integrazione: "Trasmettere il giudizio di idoneità del medico competente dell'impresa.",
        riferimento: "Art. 3, c. 6 e art. 41 D.Lgs. 81/08",
      });
    }
  }

  return { righe, rilievi, avvisi };
}
