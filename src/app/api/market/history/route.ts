import { NextResponse, type NextRequest } from "next/server";
import { signedIn } from "@/lib/kite/server";

// Daily closing prices for the Returns page: NSE stocks and ETFs plus the Nifty 50 index.
// Read-only, public market data; needs a fully signed-in user so the route can't be used by strangers.
const ROOT = process.env.MARKET_HISTORY_ROOT || "https://query1.finance.yahoo.com";
const SYM = /^[A-Z0-9&_-]{1,20}$/;
const ticker = (s: string) => (s === "NIFTY" ? "^NSEI" : `${s}.NS`);
const ist = (sec: number) => new Date((sec + 19800) * 1000).toISOString().slice(0, 10);

interface Chart { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } }

async function closes(sym: string, from: number, to: number): Promise<[string, number][] | null> {
  try {
    const url = `${ROOT}/v8/finance/chart/${encodeURIComponent(ticker(sym))}?period1=${from}&period2=${to}&interval=1d&events=history`;
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (trade-desk)", Accept: "application/json" }, next: { revalidate: 6 * 3600 } });
    if (!r.ok) return null;
    const j = (await r.json()) as Chart;
    const res = j.chart?.result?.[0], ts = res?.timestamp || [], cl = res?.indicators?.quote?.[0]?.close || [];
    const out = new Map<string, number>();
    ts.forEach((t, i) => { const c = cl[i]; if (typeof c === "number" && isFinite(c) && c > 0) out.set(ist(t), +c.toFixed(2)); });
    return out.size ? [...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)) : null;
  } catch { return null; }
}

export async function GET(req: NextRequest) {
  if (!(await signedIn())) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const syms = [...new Set((q.get("syms") || "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => SYM.test(s)))].slice(0, 80);
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(q.get("from") || "") ? q.get("from")! : "";
  if (!fromDate) return NextResponse.json({ error: "Give a from date." }, { status: 400 });
  const from = Math.floor(new Date(fromDate + "T00:00:00+05:30").getTime() / 1000) - 7 * 86400;
  const to = Math.floor(Date.now() / 1000) + 86400;
  const want = ["NIFTY", ...syms.filter((s) => s !== "NIFTY")];
  const series: Record<string, [string, number][]> = {}, missing: string[] = [];
  for (let i = 0; i < want.length; i += 8) {
    const batch = want.slice(i, i + 8);
    const got = await Promise.all(batch.map((s) => closes(s, from, to)));
    batch.forEach((s, k) => { if (got[k]) series[s] = got[k]!; else missing.push(s); });
  }
  return NextResponse.json({ series, missing }, { headers: { "Cache-Control": "private, no-store" } });
}
