import { NextResponse, type NextRequest } from "next/server";
import { signedIn } from "@/lib/kite/server";

// Finds the NSE symbol for a holdings-statement row that only has an ISIN or a company name
// (demat statements from CDSL/NSDL and some brokers don't carry trading symbols).
// Public market data only: the request holds ISINs and company names, nothing about the user.
const ROOT = process.env.MARKET_HISTORY_ROOT || "https://query1.finance.yahoo.com";
const ISIN = /^IN[A-Z0-9]{9}\d$/;

interface Quote { symbol?: string; exchange?: string; quoteType?: string }

async function lookup(q: string): Promise<string | null> {
  try {
    const url = `${ROOT}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=6&newsCount=0&listsCount=0`;
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (trade-desk)", Accept: "application/json" }, next: { revalidate: 7 * 86400 } });
    if (!r.ok) return null;
    const quotes = ((await r.json()) as { quotes?: Quote[] }).quotes || [];
    const ok = quotes.filter((x) => x.symbol && (x.quoteType === "EQUITY" || x.quoteType === "ETF"));
    const ns = ok.find((x) => x.symbol!.endsWith(".NS")) || ok.find((x) => x.symbol!.endsWith(".BO"));
    if (!ns) return null;
    const s = ns.symbol!.replace(/\.(NS|BO)$/, "");
    // A BSE-only listing comes back as a number code; the desk needs a text symbol.
    return /^[A-Z0-9&_-]{1,20}$/.test(s) && !/^\d+$/.test(s) ? s : null;
  } catch { return null; }
}

export async function POST(req: NextRequest) {
  if (!(await signedIn())) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { items?: { isin?: string; name?: string }[] };
  const list = (body.items || []).slice(0, 150).map((x) => ({
    isin: String(x.isin || "").toUpperCase().trim(),
    name: String(x.name || "").replace(/[^\w &.'-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60),
  }));
  const out: Record<string, string | null> = {};
  for (let i = 0; i < list.length; i += 6) {
    await Promise.all(list.slice(i, i + 6).map(async (x) => {
      const key = x.isin || x.name;
      if (!key) return;
      let s = ISIN.test(x.isin) ? await lookup(x.isin) : null;
      // Names like "HDFC BANK LTD" usually find the stock too; drop the company suffix to help the search.
      if (!s && x.name && !x.isin.startsWith("INF")) s = await lookup(x.name.replace(/\b(LTD|LIMITED|PVT|PRIVATE|INC|EQ|EQUITY|SHARES?)\b\.?/gi, "").trim());
      out[key] = s;
    }));
  }
  return NextResponse.json({ symbols: out });
}
