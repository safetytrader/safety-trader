import { NextResponse } from "next/server";
import { createSupabaseServer, getBearerToken } from "@/lib/supabaseServer";

// Meteo dell'ora corrente da MET Norway: gratuito, senza chiave, licenza CC BY 4.0 (fonte citata nel verbale).
// Il servizio chiede un User-Agent che identifichi l'app e di non ripetere le richieste: copia di 30 minuti.
const AGENTE = "SafetyTrader/1.0 https://safetytrader.it";

export async function GET(request: Request) {
  const token = getBearerToken(request);
  if (!token) return NextResponse.json({ error: "Accesso richiesto" }, { status: 401 });
  const { data, error } = await createSupabaseServer(token).auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "Accesso richiesto" }, { status: 401 });

  const p = new URL(request.url).searchParams;
  const la = Number(p.get("la") || NaN);
  const lo = Number(p.get("lo") || NaN);
  if (!(Math.abs(la) <= 90 && Math.abs(lo) <= 180)) {
    return NextResponse.json({ error: "Coordinate non valide" }, { status: 400 });
  }
  try {
    const r = await fetch(
      `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la.toFixed(2)}&lon=${lo.toFixed(2)}`,
      { headers: { "User-Agent": AGENTE }, next: { revalidate: 1800 }, signal: AbortSignal.timeout(8000) }
    );
    if (!r.ok) throw new Error(`MET Norway ${r.status}`);
    type Ora = { time: string; data: { instant: { details: Record<string, number> }; next_1_hours?: { summary: { symbol_code: string } } } };
    const serie = ((await r.json()) as { properties: { timeseries: Ora[] } }).properties.timeseries;
    const x = serie.filter(o => new Date(o.time).getTime() <= Date.now() + 30 * 60 * 1000).at(-1);
    if (!x) throw new Error("nessun dato per l'ora corrente");
    return NextResponse.json({
      simbolo: x.data.next_1_hours?.summary.symbol_code ?? "",
      temperatura: x.data.instant.details.air_temperature,
      vento: x.data.instant.details.wind_speed,
    });
  } catch (e) {
    console.error("Meteo:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Meteo non disponibile" }, { status: 502 });
  }
}
