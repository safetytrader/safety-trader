import { createSupabaseServer, getBearerToken } from "@/lib/supabaseServer";
import { evaluateAiAccess } from "@/lib/aiAccess";
import { consumeAiCreditAfterAnalysis } from "@/lib/aiCredit";
import { logAiCredit } from "@/lib/logAiCredit";
import { calculateAiCostEur } from "@/lib/aiPricing";
import { CHECKLIST_ITEMS } from "@/lib/constants";
import {
  verificaIncrociata,
  type AnalisiDoc,
  type FigurePos,
  type MaestranzaLite,
} from "@/lib/crossCheck";
import {
  MAX_POS_CHARS,
  isPosEngine,
  resolveModel,
  POS_EXCLUDED_IDS,
  POS_GROUPS,
  SYSTEM_ASL,
  SYSTEM_TECNICO,
  SYSTEM_VALIDATORE,
  applyCorrections,
  buildAslPrompt,
  buildTecnicoPrompt,
  buildValidatorePrompt,
  callModelJson,
  candidatePagesText,
  citedPagesText,
  cleanPages,
  computeEsito,
  normalizeVoce,
  pagesToText,
  selectPscText,
  verifyEvidence,
  type ContestoVerifica,
  type PdfPage,
  type Ruolo,
  type UsageEntry,
  type VoceVerifica,
} from "@/lib/posVerification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300; // Fluid Compute attivo: fino a 300 s anche sul piano Hobby

type Step = "tecnico" | "validatore" | "asl";

function jsonError(message: string, status: number) {
  return Response.json({ ok: false, error: message }, { status });
}

function costOf(usage: UsageEntry[]) {
  return usage.reduce((sum, u) => {
    const { costEur } = calculateAiCostEur({
      model: u.model,
      inputTokens: u.input_tokens,
      outputTokens: u.output_tokens,
      cacheReadTokens: u.cache_read_tokens ?? 0,
      cacheWriteTokens: u.cache_write_tokens ?? 0,
    });
    return sum + costEur;
  }, 0);
}

function sanitizeVoci(raw: unknown): VoceVerifica[] {
  const list = Array.isArray(raw) ? raw : [];
  const byId = new Map<string, VoceVerifica>();
  for (const r of list) {
    const id = String((r as Record<string, unknown>)?.id || "").trim();
    if (!CHECKLIST_ITEMS.some(i => i.id === id) || POS_EXCLUDED_IDS.includes(id)) continue;
    const v = normalizeVoce(r, id);
    const rec = r as Record<string, unknown>;
    if (rec.nota_validatore) v.nota_validatore = String(rec.nota_validatore);
    if (rec.nota_asl) v.nota_asl = String(rec.nota_asl);
    byId.set(id, v);
  }
  return CHECKLIST_ITEMS.filter(i => byId.has(i.id)).map(i => byId.get(i.id)!);
}

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
    return jsonError("Nessuna chiave AI configurata.", 500);
  }

  const accessToken = getBearerToken(request);
  if (!accessToken) return jsonError("Utente non autenticato.", 401);
  const supabase = createSupabaseServer(accessToken);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Utente non autenticato.", 401);

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("status, plan, api_credit_eur, role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return jsonError("Errore lettura profilo utente.", 500);
  const access = evaluateAiAccess(profile);
  if (!access.allowed) return jsonError(access.error, access.status);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Richiesta non valida.", 400);
  }

  const step = String(body.step || "") as Step;
  if (!["tecnico", "validatore", "asl"].includes(step)) return jsonError("Passaggio non valido.", 400);

  const impresaId = String(body.impresaId || "").trim();
  const ruolo: Ruolo = body.ruolo === "affidataria" ? "affidataria" : "cse";
  // Motore scelto dall'utente per la verifica POS (solo quelli ammessi)
  const motore = isPosEngine(body.motore) ? body.motore : resolveModel();
  if (/^claude/.test(motore) && !process.env.ANTHROPIC_API_KEY) {
    return jsonError("Motore Claude non configurato: manca la chiave Anthropic.", 500);
  }
  if (/^gpt/.test(motore) && !process.env.OPENAI_API_KEY) {
    return jsonError("Motore GPT non configurato: manca la chiave OpenAI.", 500);
  }
  const posFileName = String(body.posFileName || "POS.pdf").slice(0, 200);
  const posPages: PdfPage[] = cleanPages(body.posPages);
  if (!impresaId) return jsonError("Impresa non valida.", 400);
  if (posPages.length === 0) {
    return jsonError(
      "Il POS non contiene testo leggibile: probabilmente è una scansione. Serve un PDF testuale.",
      400
    );
  }

  // Impresa e cantiere (RLS: solo i propri)
  const { data: impresa, error: impErr } = await supabase
    .from("imprese")
    .select("id, nome, attivita, cantiere_id")
    .eq("id", impresaId)
    .maybeSingle();
  if (impErr || !impresa) return jsonError("Impresa non trovata.", 404);

  const { data: cantiere } = await supabase
    .from("cantieri")
    .select("id, nome, indirizzo")
    .eq("id", impresa.cantiere_id)
    .maybeSingle();

  const needPscText = step === "tecnico" && POS_GROUPS.find(g => g.id === body.groupId)?.usaPsc;
  const { data: psc } = await supabase
    .from("cantiere_psc")
    .select(needPscText ? "file_name, pages" : "file_name")
    .eq("cantiere_id", impresa.cantiere_id)
    .maybeSingle();
  const pscRow = (psc || null) as { file_name?: string; pages?: unknown } | null;

  const contesto: ContestoVerifica = {
    ruolo,
    cantiereNome: String(cantiere?.nome || ""),
    cantiereIndirizzo: String(cantiere?.indirizzo || ""),
    impresaNome: String(impresa.nome || ""),
    impresaAttivita: String(impresa.attivita || ""),
    posFileName,
    pscFileName: pscRow?.file_name ? String(pscRow.file_name) : null,
  };

  const usage: UsageEntry[] = [];
  let result: Record<string, unknown> = {};

  try {
    if (step === "tecnico") {
      const group = POS_GROUPS.find(g => g.id === body.groupId);
      if (!group) return jsonError("Gruppo di voci non valido.", 400);

      const pos = pagesToText(posPages, MAX_POS_CHARS);
      const pscSel = group.usaPsc
        ? selectPscText(cleanPages(pscRow?.pages), contesto)
        : { text: "", parziale: false };

      const json = await callModelJson(
        SYSTEM_TECNICO,
        buildTecnicoPrompt({
          ids: group.ids,
          contesto,
          posText: pos.text,
          posTroncatoDaPagina: pos.truncatedAt,
          pscText: pscSel.text,
          pscParziale: pscSel.parziale,
          usaPsc: group.usaPsc,
        }),
        5000,
        usage,
        motore
      );

      const raw = Array.isArray(json.voci) ? json.voci : [];
      const voci = group.ids.map(id => {
        const found = raw.find(r => String((r as Record<string, unknown>)?.id) === id);
        if (found) return normalizeVoce(found, id);
        const v = normalizeVoce({ esito: "assente" }, id);
        v.motivazione = "La voce non è stata restituita dall'analisi: verificarla manualmente.";
        return v;
      });
      verifyEvidence(voci, posPages);

      const avvisi: string[] = [];
      if (pos.truncatedAt) avvisi.push(`Il POS è stato letto fino a pagina ${pos.truncatedAt - 1}: documento troppo lungo.`);
      if (group.usaPsc && !contesto.pscFileName) avvisi.push("PSC del cantiere non caricato: confronto con il PSC non eseguito.");
      if (pscSel.parziale) avvisi.push("PSC lungo: per il confronto sono state usate le pagine più pertinenti.");
      // Gruppo "a": nominativi delle figure dichiarati nel POS, per la verifica incrociata
      let figure: Record<string, { nome: string; pagina: number | null } | null> | null = null;
      if (group.ids.includes("a5") && json.figure && typeof json.figure === "object") {
        figure = {};
        for (const k of ["datore_lavoro", "rspp", "medico_competente", "rls"]) {
          const f = (json.figure as Record<string, unknown>)[k] as Record<string, unknown> | string | null;
          const nome = typeof f === "string" ? f : String((f as Record<string, unknown>)?.nome || "");
          const pag = typeof f === "object" && f ? Number((f as Record<string, unknown>).pagina) : NaN;
          figure[k] = nome.trim() && nome.trim().toLowerCase() !== "null"
            ? { nome: nome.trim(), pagina: Number.isFinite(pag) ? pag : null }
            : null;
        }
      }
      result = { voci, avvisi, figure };
    }

    if (step === "validatore") {
      const voci = sanitizeVoci(body.voci);
      if (voci.length === 0) return jsonError("Nessuna voce da validare.", 400);
      const json = await callModelJson(
        SYSTEM_VALIDATORE,
        buildValidatorePrompt({
          contesto,
          voci,
          citedText: citedPagesText(voci, posPages),
          candidateText: candidatePagesText(voci, posPages),
        }),
        5000,
        usage,
        motore
      );
      applyCorrections(voci, json.voci, "nota_validatore");
      for (const v of voci) if (!v.nota_validatore) v.nota_validatore = "Confermo.";
      verifyEvidence(voci, posPages);
      result = { voci };
    }

    if (step === "asl") {
      const voci = sanitizeVoci(body.voci);
      if (voci.length === 0) return jsonError("Nessuna voce da ricontrollare.", 400);
      const json = await callModelJson(
        SYSTEM_ASL,
        buildAslPrompt({
          contesto,
          voci,
          frontespizio: pagesToText(posPages.slice(0, 3), 12_000).text,
          citedText: citedPagesText(voci, posPages, 60_000),
        }),
        5000,
        usage,
        motore
      );
      // Il Tecnico ASL può cambiare un esito solo portando un'evidenza ritrovata nel testo del POS:
      // altrimenti la sua osservazione resta come nota e l'esito non cambia (niente rilievi senza evidenza).
      const prima = new Map(voci.map(v => [v.id, JSON.parse(JSON.stringify(v)) as VoceVerifica]));
      const conEvidenza = new Set(
        (Array.isArray(json.voci) ? json.voci : [])
          .filter(r => Array.isArray((r as Record<string, unknown>)?.evidenze) && ((r as Record<string, unknown>).evidenze as unknown[]).length > 0)
          .map(r => String((r as Record<string, unknown>).id))
      );
      applyCorrections(voci, json.voci, "nota_asl");
      verifyEvidence(voci, posPages);
      for (let i = 0; i < voci.length; i += 1) {
        const v = voci[i];
        const old = prima.get(v.id);
        if (!old || old.esito === v.esito) continue;
        const provata = conEvidenza.has(v.id) && v.evidenze.some(e => e.riscontrata);
        if (!provata) {
          voci[i] = {
            ...old,
            nota_asl: `Proposta del Tecnico ASL non applicata perché priva di evidenza nel testo (proponeva: ${v.esito.replace("_", " ")}). ${v.nota_asl || ""}`.trim(),
          };
        }
      }

      // Verifica incrociata delle figure e del rapporto di lavoro (solo codice, nessuna chiamata AI)
      let incroci: ReturnType<typeof verificaIncrociata> | null = null;
      try {
        const { data: docsRows } = await supabase
          .from("documents")
          .select("nome_file")
          .eq("impresa_id", impresaId);
        const nomiFile = new Set((docsRows || []).map(r => String(r.nome_file || "")));
        const { data: anaRows } = await supabase
          .from("document_analysis")
          .select("document_type, extracted_data, created_at")
          .eq("impresa_id", impresaId)
          .order("created_at", { ascending: false })
          .limit(500);
        // Ultima analisi per file ancora archiviato
        const visti = new Set<string>();
        const analisi = (anaRows || []).filter(r => {
          const fn = String((r.extracted_data as Record<string, unknown>)?.file_name || "");
          if (!fn || !nomiFile.has(fn) || visti.has(fn)) return false;
          visti.add(fn);
          return true;
        }) as AnalisiDoc[];
        const { data: maeRows } = await supabase
          .from("maestranze")
          .select("nome, idoneita, unilav, datore, appartenenza")
          .eq("impresa_id", impresaId);
        incroci = verificaIncrociata({
          impresaNome: contesto.impresaNome,
          figurePos: (body.figurePos || null) as FigurePos | null,
          analisi,
          maestranze: (maeRows || []) as MaestranzaLite[],
          dataVerifica: new Date().toISOString().slice(0, 10),
        });
        if (!analisi.length) {
          incroci.avvisi.push("Verifica incrociata: rianalizzare i documenti dell'impresa per leggere i nominativi (analisi precedenti senza dati).");
        }
      } catch (e) {
        console.error("[POS verifica] verifica incrociata non riuscita", e instanceof Error ? e.message : e);
      }

      const esitoProposto = computeEsito([...voci, ...(incroci?.rilievi || [])]);
      const osservazioni = Array.isArray(json.osservazioni_generali)
        ? json.osservazioni_generali.map(String).filter(Boolean).slice(0, 10)
        : [];
      const sintesi = String(json.sintesi || "").slice(0, 1200);
      const avvisi = Array.isArray(body.avvisi) ? body.avvisi.map(String).slice(0, 20) : [];
      const costoPrecedente = Number(body.costoPrecedenteEur) || 0;

      const { data: saved, error: saveErr } = await supabase
        .from("pos_verifiche")
        .insert({
          impresa_id: impresaId,
          cantiere_id: impresa.cantiere_id,
          user_id: user.id,
          document_id: body.documentId ? String(body.documentId) : null,
          ruolo,
          stato: "bozza",
          pos_file_name: posFileName,
          pos_page_count: posPages.length,
          psc_file_name: contesto.pscFileName,
          items: Object.fromEntries(voci.map(v => [v.id, v])),
          esito_proposto: esitoProposto,
          sintesi,
          team: { osservazioni_generali: osservazioni, incroci },
          warnings: [...avvisi, ...(incroci?.avvisi || [])],
          model: usage[0]?.model || null,
          cost_eur: costoPrecedente + costOf(usage),
        })
        .select("id")
        .single();
      if (saveErr) console.error("[POS verifica] salvataggio fallito", saveErr.message);

      result = {
        voci,
        esitoProposto,
        osservazioniGenerali: osservazioni,
        sintesi,
        incroci,
        verificaId: saved?.id || null,
      };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Errore durante la verifica.";
    console.error(`[POS verifica] ${step}`, message);
    await chargeCredit(user.id, posFileName, step, usage, impresaId, impresa.cantiere_id);
    return jsonError(message, 502);
  }

  const credit = await chargeCredit(user.id, posFileName, step, usage, impresaId, impresa.cantiere_id);
  return Response.json({ ok: true, step, ...result, costoEur: costOf(usage), aiUsage: credit });
}

async function chargeCredit(
  userId: string,
  posFileName: string,
  step: string,
  usage: UsageEntry[],
  impresaId: string,
  cantiereId: string
) {
  if (!usage.length) return null;
  try {
    const credit = await consumeAiCreditAfterAnalysis({
      userId,
      documentName: posFileName,
      documentType: `POS_VERIFICA_${step.toUpperCase()}`,
      usageEntries: usage,
    });
    try {
      await logAiCredit({
        userId,
        cantiereId,
        impresaId,
        action: `verifica_pos_${step}`,
        model: usage[0]?.model ?? null,
        inputTokens: usage.reduce((s, u) => s + u.input_tokens, 0),
        outputTokens: usage.reduce((s, u) => s + u.output_tokens, 0),
        costEur: credit?.cost_eur ?? costOf(usage),
        creditBefore: credit?.credit_before ?? null,
        creditAfter: credit?.credit_after ?? null,
        metadata: { posFileName, step },
      });
    } catch (logErr) {
      console.error("[POS verifica] log crediti fallito", logErr instanceof Error ? logErr.message : logErr);
    }
    return credit;
  } catch (err) {
    console.error("[POS verifica] consumo credito fallito", err instanceof Error ? err.message : err);
    return null;
  }
}

