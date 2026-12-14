import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type LogAiCreditParams = {
  userId: string | null;
  cantiereId?: string | null;
  impresaId?: string | null;
  documentoId?: string | null;
  action?: string;
  provider?: string;
  model?: string | null;
  inputTokens?: number;
  outputTokens?: number;
  costEur?: number;
  creditBefore?: number | null;
  creditAfter?: number | null;
  status?: "success" | "error";
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Client creato alla prima chiamata, non al caricamento del modulo:
 * se la chiave di servizio manca, fallisce solo il log (gestito dal chiamante)
 * invece di bloccare l'intera pubblicazione su Vercel ("supabaseKey is required").
 */
let supabaseAdminClient: SupabaseClient | null = null;
function getSupabaseAdmin() {
  if (!supabaseAdminClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY non configurata.");
    supabaseAdminClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseAdminClient;
}

export async function logAiCredit({
  userId,
  cantiereId = null,
  impresaId = null,
  documentoId = null,
  action = "analisi_documento",
  provider = "openai",
  model = null,
  inputTokens = 0,
  outputTokens = 0,
  costEur = 0,
  creditBefore = null,
  creditAfter = null,
  status = "success",
  errorMessage = null,
  metadata = {},
}: LogAiCreditParams) {
  const { error } = await getSupabaseAdmin().from("ai_credit_logs").insert({
    user_id: userId,
    cantiere_id: cantiereId,
    impresa_id: impresaId,
    documento_id: documentoId,
    action,
    provider,
    model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cost_eur: costEur,
    credit_before: creditBefore,
    credit_after: creditAfter,
    status,
    error_message: errorMessage,
    metadata,
  });

  if (error) {
    console.error("Errore salvataggio log credito AI:", error);
  }
}