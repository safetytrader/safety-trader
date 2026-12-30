import { supabase } from "@/lib/supabaseClient";

/* Intestazione dei verbali: dati personali e logo, scritti una volta sola nelle impostazioni account. */

export type DatiIntestazione = {
  titolo: string;
  nome: string;
  cognome: string;
  albo: string;
  societa: string;
  sede_via: string;
  sede_cap: string;
  sede_citta: string;
  piva: string;
  cf: string;
  tel: string;
  mail: string;
  pec: string;
  logo: string;
};
/** Come compare sul verbale: nome in grassetto, righe sotto, logo. `r` è tutto su una riga, per il piè di pagina. */
export type Intestazione = { n?: string; r?: string; l?: string[]; logo?: string; chi?: string };

export const CAMPI_INTESTAZIONE = [
  "titolo", "nome", "cognome", "albo", "societa", "sede_via", "sede_cap", "sede_citta", "piva", "cf", "tel", "mail", "pec", "logo",
] as const;
const RIGA = 78; // caratteri che stanno su una riga del PDF accanto al logo

/** Unisce i pezzi finché stanno su una riga, senza mai spezzarne uno. */
function inRighe(pezzi: string[]) {
  const o: string[] = [];
  for (const p of pezzi.filter(Boolean)) {
    const u = o.at(-1);
    if (u && u.length + 3 + p.length <= RIGA) o[o.length - 1] = `${u} · ${p}`;
    else o.push(p);
  }
  return o;
}

export function componiIntestazione(d: Partial<DatiIntestazione>): Intestazione {
  const x = (k: keyof DatiIntestazione) => String(d[k] ?? "").replace(/\s+/g, " ").trim();
  const nome = [x("titolo"), x("nome"), x("cognome")].filter(Boolean).join(" ");
  const persona = nome && x("nome") + x("cognome") ? nome : "";
  const societa = x("societa");
  const stesso = societa.toLowerCase() === persona.toLowerCase() || societa.toLowerCase() === `${x("nome")} ${x("cognome")}`.trim().toLowerCase();
  const n = stesso || !societa ? persona : societa;
  const citta = [x("sede_cap"), x("sede_citta")].filter(Boolean).join(" ");
  const l = [
    ...inRighe([n === persona ? "" : persona, x("albo")]),
    ...inRighe([[x("sede_via"), citta].filter(Boolean).join(", "), x("piva") && `P. IVA ${x("piva")}`, x("cf") && x("cf") !== x("piva") ? `C.F. ${x("cf")}` : ""]),
    ...inRighe([x("tel") && `Tel. ${x("tel")}`, x("mail"), x("pec") && `PEC ${x("pec")}`]),
  ];
  const o: Intestazione = {};
  if (n) o.n = n;
  if (l.length) Object.assign(o, { l, r: l.join(" · ") });
  if (persona) o.chi = persona;
  if (d.logo) o.logo = d.logo;
  return o;
}

/** Dati salvati; finché l'utente non li ha completati valgono quelli della registrazione. */
export async function leggiDatiIntestazione(userId: string): Promise<Partial<DatiIntestazione>> {
  const [studio, profilo] = await Promise.all([
    supabase.from("sopralluoghi_studio").select("dati").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("nome, cognome, societa, sede_via, sede_cap, sede_citta").eq("id", userId).maybeSingle(),
  ]);
  if (studio.error) throw studio.error;
  return { ...((profilo.data ?? {}) as Partial<DatiIntestazione>), ...((studio.data?.dati ?? {}) as Partial<DatiIntestazione>) };
}
export const leggiIntestazione = async (userId: string) => componiIntestazione(await leggiDatiIntestazione(userId));

export async function salvaDatiIntestazione(userId: string, d: Partial<DatiIntestazione>) {
  const dati = Object.fromEntries(CAMPI_INTESTAZIONE.map(k => [k, String(d[k] ?? "").trim()]));
  const { error } = await supabase.from("sopralluoghi_studio").upsert({ user_id: userId, dati, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Logo ridotto a misura di stampa; il PNG tiene la trasparenza, se pesa troppo diventa JPG su bianco. */
export async function preparaLogo(f: File): Promise<string> {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image();
    i.src = u;
    await i.decode();
    const w = i.naturalWidth || 400;
    const h = i.naturalHeight || 200;
    const k = Math.min(/svg/.test(f.type) ? 9 : 1, 600 / w, 260 / h);
    const disegna = (fondo: boolean) => {
      const q = document.createElement("canvas");
      q.width = Math.max(1, Math.round(w * k));
      q.height = Math.max(1, Math.round(h * k));
      const c = q.getContext("2d")!;
      if (fondo) {
        c.fillStyle = "#fff";
        c.fillRect(0, 0, q.width, q.height);
      }
      c.drawImage(i, 0, 0, q.width, q.height);
      return q;
    };
    const png = disegna(false).toDataURL("image/png");
    return png.length < 160_000 ? png : disegna(true).toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(u);
  }
}
