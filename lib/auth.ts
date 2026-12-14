import { supabase } from "@/lib/supabaseClient";
import { fetchUserProfile, syncProfilePersonalFields } from "@/lib/userProfile";

export type ProfileData = {
  nome?: string;
  cognome?: string;
  societa?: string;
  sede_via?: string;
  sede_cap?: string;
  sede_citta?: string;
};

export type AuthAccessErrorCode =
  | "PENDING_APPROVAL"
  | "ACCOUNT_BLOCKED"
  | "NOT_AUTHORIZED"
  | "INVALID_CREDENTIALS"
  | "EMAIL_NOT_CONFIRMED"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "UNKNOWN";

export class AuthAccessError extends Error {
  code: AuthAccessErrorCode;

  constructor(code: AuthAccessError["code"], message: string) {
    super(message);
    this.name = "AuthAccessError";
    this.code = code;
  }
}

type AuthErrorLike = { name?: string; code?: string; status?: number; message?: string };

const SERVICE_UNAVAILABLE_MESSAGE =
  "Servizio momentaneamente non raggiungibile. Riprova tra qualche minuto.";

/** Nessuna sessione attiva: non è un errore, l'utente semplicemente non è loggato. */
function isSessionMissing(err: unknown) {
  const e = (err ?? {}) as AuthErrorLike;
  return e.name === "AuthSessionMissingError" || /auth session missing/i.test(e.message ?? "");
}

/** Supabase non raggiungibile (rete, progetto in pausa, errore 5xx). */
function isServiceUnavailable(err: unknown) {
  const e = (err ?? {}) as AuthErrorLike;
  if (e.name === "AuthRetryableFetchError") return true;
  if (typeof e.status === "number" && (e.status === 0 || e.status >= 500)) return true;
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(
    e.message ?? ""
  );
}

/** Traduce gli errori di Supabase Auth in messaggi chiari per il login. */
function toLoginError(err: unknown): AuthAccessError {
  const e = (err ?? {}) as AuthErrorLike;
  const msg = e.message ?? "";
  if (isServiceUnavailable(err)) {
    return new AuthAccessError("SERVICE_UNAVAILABLE", SERVICE_UNAVAILABLE_MESSAGE);
  }
  if (e.code === "invalid_credentials" || /invalid login credentials/i.test(msg)) {
    return new AuthAccessError("INVALID_CREDENTIALS", "Email o password non corretti.");
  }
  if (e.code === "email_not_confirmed" || /email not confirmed/i.test(msg)) {
    return new AuthAccessError(
      "EMAIL_NOT_CONFIRMED",
      "Email non ancora confermata: apri il link di conferma che hai ricevuto."
    );
  }
  if (e.code === "over_request_rate_limit" || e.status === 429) {
    return new AuthAccessError(
      "RATE_LIMITED",
      "Troppi tentativi di accesso. Attendi qualche minuto e riprova."
    );
  }
  return new AuthAccessError("UNKNOWN", "Accesso non riuscito. Riprova.");
}

async function fetchProfileOrThrow(userId: string) {
  try {
    return await fetchUserProfile(userId);
  } catch (err) {
    await supabase.auth.signOut().catch(() => {});
    if (isServiceUnavailable(err)) {
      throw new AuthAccessError("SERVICE_UNAVAILABLE", SERVICE_UNAVAILABLE_MESSAGE);
    }
    throw new AuthAccessError("UNKNOWN", "Impossibile verificare il profilo utente. Riprova.");
  }
}

function normalizeProfileData(profileData?: ProfileData) {
  if (!profileData) return {};
  return {
    nome: String(profileData.nome ?? "").trim(),
    cognome: String(profileData.cognome ?? "").trim(),
    societa: String(profileData.societa ?? "").trim(),
    sede_via: String(profileData.sede_via ?? "").trim(),
    sede_cap: String(profileData.sede_cap ?? "").trim(),
    sede_citta: String(profileData.sede_citta ?? "").trim(),
  };
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    if (isSessionMissing(error)) return null;
    throw error;
  }
  return data.user;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw toLoginError(error);

  const profile = data.user ? await fetchProfileOrThrow(data.user.id) : null;
  if (!profile || profile.status !== "approved") {
    await supabase.auth.signOut();
    if (profile?.status === "pending") {
      throw new AuthAccessError(
        "PENDING_APPROVAL",
        "Account in attesa di approvazione."
      );
    }
    if (profile?.status === "blocked") {
      throw new AuthAccessError("ACCOUNT_BLOCKED", "Account bloccato.");
    }
    throw new AuthAccessError(
      "NOT_AUTHORIZED",
      "Account non abilitato all'accesso. Contatta l'amministratore."
    );
  }

  return data;
}

export async function signUp(
  email: string,
  password: string,
  profileData?: ProfileData
) {
  const data = normalizeProfileData(profileData);
  const { data: result, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data,
    },
  });
  if (error) throw error;

  if (result.user?.id) {
    try {
      await syncProfilePersonalFields(result.user.id, data);
    } catch {
      /* profilo creato dal trigger DB; sync best-effort */
    }
  }

  return result;
}

export async function updateUserProfile(profileData: ProfileData) {
  const data = normalizeProfileData(profileData);
  const { data: result, error } = await supabase.auth.updateUser({ data });
  if (error) throw error;

  const userId = result.user?.id;
  if (userId) {
    try {
      await syncProfilePersonalFields(userId, data);
    } catch {
      /* best-effort sync tabella profiles */
    }
  }

  return result;
}

/** Verifica che l'utente corrente sia approvato; altrimenti esegue logout. */
export async function ensureApprovedSession() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) {
    if (isSessionMissing(error)) return null;
    if (isServiceUnavailable(error)) {
      throw new AuthAccessError("SERVICE_UNAVAILABLE", SERVICE_UNAVAILABLE_MESSAGE);
    }
    throw error;
  }
  if (!user) return null;

  const profile = await fetchProfileOrThrow(user.id);
  if (!profile || profile.status !== "approved") {
    await supabase.auth.signOut();
    if (profile?.status === "pending") {
      throw new AuthAccessError(
        "PENDING_APPROVAL",
        "Account in attesa di approvazione."
      );
    }
    if (profile?.status === "blocked") {
      throw new AuthAccessError("ACCOUNT_BLOCKED", "Account bloccato.");
    }
    throw new AuthAccessError(
      "NOT_AUTHORIZED",
      "Account non autorizzato."
    );
  }

  return { user, profile };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function resetPassword(email: string) {
  if (typeof window === "undefined") {
    throw new Error("resetPassword è disponibile solo lato client.");
  }
  const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
  return data;
}

export async function updatePassword(newPassword: string) {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) throw error;
  return data;
}
