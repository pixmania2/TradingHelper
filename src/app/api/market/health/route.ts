import { NextResponse, type NextRequest } from "next/server";
import { signedIn } from "@/lib/kite/server";
import { betaOf, type FactMap } from "@/lib/health";
import { assetOf, baseSym, fromIndustry } from "@/lib/sectors";

// Sector and market sensitivity for the health check. Public market data only: the request holds symbols, no quantities or names.
const ROOT = process.env.MARKET_HISTORY_ROOT || "https://query1.finance.yahoo.com";
const SYM = /^[A-Z0-9&_-]{1,20}$/;
const get = async (path: string, days: number) => {
  const r = await fetch(ROOT + path, { headers: { "User-Agent": "Mozilla/5.0 (trade-desk)", Accept: "application/json" }, next: { revalidate: days * 86400 } });
  return r.ok ? r.json() : null;
};

/** Closing price per week (keyed by that week's Monday, India time) over two years. */
async function weekly(ticker: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  try {
    const j = (await get(`/v8/finance/chart/${encodeURIComponent(ticker)}?range=2y&interval=1wk`, 1)) as { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } } | null;
    const r = j?.chart?.result?.[0], close = r?.indicators?.quote?.[0]?.close || [];
    (r?.timestamp || []).forEach((t, i) => {
      const c = close[i]; if (typeof c !== "number" || !(c > 0)) return;
      const d = new Date((t + 19800) * 1000); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      out.set(d.toISOString().slice(0, 10), c);
    });
  } catch {}
  return out;
}

async function about(sym: string): Promise<{ sector: string | null; fund: boolean }> {
  try {
    const t = `${baseSym(sym)}.NS`;
    const j = (await get(`/v1/finance/search?q=${encodeURIComponent(t)}&quotesCount=6&newsCount=0&listsCount=0`, 30)) as { quotes?: { symbol?: string; quoteType?: string; sector?: string; industry?: string; longname?: string; shortname?: string }[] } | null;
    const q = j?.quotes?.find((x) => x.symbol === t);
    return { sector: fromIndustry(q?.sector, q?.industry), fund: q?.quoteType === "ETF" || /\b(ETF|BeES|Exchange Traded)\b/i.test(`${q?.longname || ""} ${q?.shortname || ""}`) };
  } catch { return { sector: null, fund: false }; }
}

export async function GET(req: NextRequest) {
  if (!(await signedIn())) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const syms = [...new Set((req.nextUrl.searchParams.get("syms") || "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => SYM.test(s)))].slice(0, 150);
  const index = await weekly("^NSEI"), facts: FactMap = {};
  for (let i = 0; i < syms.length; i += 8) {
    await Promise.all(syms.slice(i, i + 8).map(async (s) => {
      const known = assetOf(s), look = known.sector == null && known.kind === "stock";
      const [info, prices] = await Promise.all([look ? about(s) : { sector: known.sector, fund: false }, weekly(`${baseSym(s)}.NS`)]);
      const isStock = known.kind === "stock" && !info.fund;
      facts[s] = { sector: info.sector, fund: info.fund, beta: index.size ? betaOf(prices, index, isStock) : null };
    }));
  }
  return NextResponse.json({ facts }, { headers: { "Cache-Control": "private, no-store" } });
}
