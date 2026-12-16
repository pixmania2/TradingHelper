import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { cookieFor, kiteGet, kiteKeys, signedIn } from "@/lib/kite/server";
import type { KiteSync } from "@/lib/kite/types";

interface RawHolding { tradingsymbol: string; exchange: string; quantity: number; t1_quantity?: number; average_price: number; last_price: number; close_price?: number; day_change_percentage?: number }
interface RawTrade { trade_id: string; order_id: string; tradingsymbol: string; exchange: string; transaction_type: "BUY" | "SELL"; quantity: number; average_price: number; product: string; fill_timestamp?: string; exchange_timestamp?: string }
interface RawPositions { net?: { tradingsymbol: string; exchange: string; product: string; last_price: number; quantity?: number; average_price?: number; close_price?: number }[] }
interface RawMargins { net?: number }
interface RawProfile { user_shortname?: string; user_id?: string }

/** GET = status only; POST = fetch holdings and today's trades (read-only). */
export async function GET() {
  const u = await signedIn();
  if (!u) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const jar = await cookies();
  return NextResponse.json({ configured: !!kiteKeys(u), connected: !!jar.get(cookieFor(u))?.value });
}

export async function POST() {
  const u = await signedIn();
  if (!u) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!kiteKeys(u)) return NextResponse.json({ error: "Kite keys are not set on the server.", configured: false }, { status: 400 });
  const jar = await cookies();
  const token = jar.get(cookieFor(u))?.value;
  if (!token) return NextResponse.json({ error: "Log in to Kite first.", expired: true }, { status: 401 });
  try {
    const [h, t, prof, funds, pos] = await Promise.all([
      kiteGet<RawHolding[]>(u, "/portfolio/holdings", token),
      kiteGet<RawTrade[]>(u, "/trades", token),
      kiteGet<RawProfile>(u, "/user/profile", token).catch(() => ({}) as RawProfile),
      kiteGet<RawMargins>(u, "/user/margins/equity", token).catch(() => null),
      kiteGet<RawPositions>(u, "/portfolio/positions", token).catch(() => null),
    ]);
    const body: KiteSync = {
      at: new Date().toISOString(),
      user: prof.user_shortname || prof.user_id || "",
      cash: typeof funds?.net === "number" ? funds.net : null,
      positions: (pos?.net || []).filter((x) => x.product === "CNC" && x.last_price > 0 && (x.exchange === "NSE" || x.exchange === "BSE")).map((x) => ({ sym: x.tradingsymbol, ltp: x.last_price })),
      holdings: [
        ...h.map((x) => ({ sym: x.tradingsymbol, exchange: x.exchange, qty: (x.quantity || 0) + (x.t1_quantity || 0), avg: x.average_price, ltp: x.last_price, close: x.close_price ?? null, dayPct: x.day_change_percentage ?? null })),
        // Delivery buys sit under Positions until they settle (about a day); count them so Kite and the desk line up.
        ...(pos?.net || []).filter((x) => x.product === "CNC" && (x.quantity || 0) > 0 && (x.exchange === "NSE" || x.exchange === "BSE") && !h.some((y) => y.tradingsymbol === x.tradingsymbol))
          .map((x) => ({ sym: x.tradingsymbol, exchange: x.exchange, qty: x.quantity || 0, avg: x.average_price || 0, ltp: x.last_price, close: x.close_price || null,
            dayPct: x.close_price ? (x.last_price / x.close_price - 1) * 100 : null, settling: true })),
      ],
      trades: t.filter((x) => x.product === "CNC").map((x) => ({ id: x.trade_id, order: x.order_id, sym: x.tradingsymbol, exchange: x.exchange, side: x.transaction_type, qty: x.quantity, price: x.average_price, at: x.fill_timestamp || x.exchange_timestamp || "" })),
    };
    return NextResponse.json(body);
  } catch (e) {
    const expired = !!(e as { expired?: boolean }).expired;
    const res = NextResponse.json({ error: (e as Error).message, expired }, { status: expired ? 401 : 502 });
    if (expired) res.cookies.set(cookieFor(u), "", { path: "/api/kite", maxAge: 0 });
    return res;
  }
}
