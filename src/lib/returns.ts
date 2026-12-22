// Portfolio performance against the Nifty 50, using daily closing prices.
// "Same money in Nifty" puts each buy's cost into the Nifty on the buy date and takes it out on the sell date.
import { all, openLots, px, type Items } from "./domain";
import { diff, today } from "./format";
import type { Sell } from "./types";

export type Series = Record<string, [string, number][]>; // symbol -> [date, close] oldest first; "NIFTY" is the index
export const NIFTY = "NIFTY";

interface Piece { sym: string; qty: number; buyDate: string; cost: number; sellDate?: string; proceeds?: number }
export function pieces(items: Items): Piece[] {
  const out: Piece[] = openLots(items).map((l) => ({ sym: l.sym, qty: l.qty, buyDate: l.date, cost: l.qty * l.price }));
  for (const s of all<Sell>(items, "sell")) out.push({ sym: s.sym, qty: s.qty, buyDate: s.buyDate, cost: s.qty * s.buyPrice, sellDate: s.date, proceeds: s.qty * s.price });
  return out.sort((a, b) => (a.buyDate < b.buyDate ? -1 : 1));
}

/** Close on or before a date (carries the last close over holidays). */
export function closer(rows: [string, number][] | undefined) {
  const r = rows || [];
  return (d: string, fallback: number | null = null) => {
    let lo = 0, hi = r.length - 1, ans = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (r[m][0] <= d) { ans = m; lo = m + 1; } else hi = m - 1; }
    return ans >= 0 ? r[ans][1] : r.length ? r[0][1] : fallback;
  };
}

export interface Point { date: string; value: number; nifty: number; invested: number }
export interface Perf { points: Point[]; value: number; nifty: number; invested: number; gain: number; niftyGain: number; xirr: number | null; niftyXirr: number | null; days: number; start: string | null; missing: string[] }

export function performance(items: Items, series: Series): Perf | null {
  const P = pieces(items);
  if (!P.length || !series[NIFTY]?.length) return null;
  const t = today(), start = P[0].buyDate;
  const nf = closer(series[NIFTY]);
  const close: Record<string, ReturnType<typeof closer>> = {};
  const missing = [...new Set(P.map((p) => p.sym))].filter((s) => !series[s]?.length);
  for (const p of P) close[p.sym] ||= closer(series[p.sym]);
  const units = P.map((p) => p.cost / (nf(p.buyDate) || 1));
  const priceOn = (p: Piece, d: string) => {
    if (d >= t) { const live = px(items, p.sym); if (live) return live; }
    return close[p.sym](d, p.cost / p.qty) ?? p.cost / p.qty;
  };
  const at = (d: string): Point => {
    let value = 0, nifty = 0, invested = 0;
    P.forEach((p, i) => {
      if (p.buyDate > d) return;
      invested += p.cost;
      if (p.sellDate && p.sellDate <= d) { value += p.proceeds!; nifty += units[i] * (nf(p.sellDate) || 0); }
      else { value += p.qty * priceOn(p, d); nifty += units[i] * (nf(d) || 0); }
    });
    return { date: d, value, nifty, invested };
  };
  const dates = series[NIFTY].map((r) => r[0]).filter((d) => d >= start && d < t);
  const points = [...dates, t].map(at);
  const last = points[points.length - 1];
  const flows = (end: number, sellValue: (p: Piece, i: number) => number) => {
    const f: [string, number][] = P.map((p) => [p.buyDate, -p.cost]);
    P.forEach((p, i) => { if (p.sellDate) f.push([p.sellDate, sellValue(p, i)]); });
    f.push([t, end]);
    return f;
  };
  const days = diff(start, t);
  const open = (v: number, held: (p: Piece, i: number) => number) => v - P.reduce((a, p, i) => a + (p.sellDate ? held(p, i) : 0), 0);
  const xr = days >= 90 ? xirr(flows(open(last.value, (p) => p.proceeds!), (p) => p.proceeds!)) : null;
  const nx = days >= 90 ? xirr(flows(open(last.nifty, (_p, i) => units[i] * (nf(P[i].sellDate!) || 0)), (_p, i) => units[i] * (nf(P[i].sellDate!) || 0))) : null;
  return { points, value: last.value, nifty: last.nifty, invested: last.invested, gain: last.value - last.invested, niftyGain: last.nifty - last.invested, xirr: xr, niftyXirr: nx, days, start, missing };
}

/** Annualised return for dated cash flows (negative = money in). */
export function xirr(flows: [string, number][]): number | null {
  if (!flows.some((f) => f[1] < 0) || !flows.some((f) => f[1] > 0)) return null;
  const d0 = flows[0][0];
  const npv = (r: number) => flows.reduce((a, [d, v]) => a + v / Math.pow(1 + r, diff(d0, d) / 365), 0);
  let lo = -0.99, hi = 10;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (npv(lo) * npv(m) <= 0) hi = m; else lo = m; }
  return ((lo + hi) / 2) * 100;
}
