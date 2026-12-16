// Capital gains estimates for Indian listed shares, ETFs and bonds.
// Rules as of FY 2026-27 (unchanged by Budget 2026): held more than 12 months = long-term.
// Listed equity: STCG 20%, LTCG 12.5% above ₹1.25 lakh a year. Listed bonds: STCG at your slab, LTCG 12.5%, no allowance.
// 4% cess on top. Surcharge, STT, brokerage and carried-forward losses are left out: this is an estimate.
import { addD, addY, diff, today } from "./format";
import { all, cfg, openLots, px, type Items } from "./domain";
import type { Lot, Sell } from "./types";

export const RATES = { stcg: 0.2, ltcg: 0.125, allowance: 125000, cess: 0.04 };

export interface FY { label: string; start: string; end: string }
export function fyOf(date: string): FY {
  const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)), s = m >= 4 ? y : y - 1;
  return { label: `FY ${s}-${String((s + 1) % 100).padStart(2, "0")}`, start: `${s}-04-01`, end: `${s + 1}-03-31` };
}

/** Long-term when held for more than 12 months. */
export const isLong = (buy: string, sell: string) => sell > addY(buy, 1);
export const longFrom = (buy: string) => addD(addY(buy, 1), 1);

export interface Gain { sym: string; qty: number; buyDate: string; buyPrice: number; date: string; price: number; gain: number; long: boolean; bond: boolean; days: number }

const bondSyms = (items: Items) => new Set(all<Lot>(items, "lot").filter((l) => l.kind === "Bond").map((l) => l.sym));

export function realised(items: Items): Gain[] {
  const bonds = bondSyms(items);
  return all<Sell>(items, "sell").map((s) => ({
    sym: s.sym, qty: s.qty, buyDate: s.buyDate, buyPrice: s.buyPrice, date: s.date, price: s.price,
    gain: (s.price - s.buyPrice) * s.qty, long: isLong(s.buyDate, s.date), bond: bonds.has(s.sym), days: diff(s.buyDate, s.date),
  })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export interface TaxSum { stEq: number; stBond: number; ltEq: number; ltBond: number; allowanceUsed: number; allowanceLeft: number; taxable: number; tax: number; lossCarried: number }

/** Sets losses off the way the law allows (short-term losses against any gain, long-term only against long-term), highest-taxed first. */
export function taxFor(gains: Gain[], slab = 0.3): TaxSum {
  let stEq = 0, stBond = 0, ltEq = 0, ltBond = 0;
  for (const g of gains) { if (g.long) { if (g.bond) ltBond += g.gain; else ltEq += g.gain; } else { if (g.bond) stBond += g.gain; else stEq += g.gain; } }
  let stLoss = -Math.min(0, stEq) - Math.min(0, stBond), ltLoss = -Math.min(0, ltEq) - Math.min(0, ltBond);
  stEq = Math.max(0, stEq); stBond = Math.max(0, stBond); ltEq = Math.max(0, ltEq); ltBond = Math.max(0, ltBond);
  const use = (pool: number, loss: number) => { const u = Math.min(pool, loss); return [pool - u, loss - u]; };
  const stBondFirst = slab >= RATES.stcg;
  if (stBondFirst) { [stBond, stLoss] = use(stBond, stLoss); [stEq, stLoss] = use(stEq, stLoss); }
  else { [stEq, stLoss] = use(stEq, stLoss); [stBond, stLoss] = use(stBond, stLoss); }
  [ltBond, stLoss] = use(ltBond, stLoss); [ltEq, stLoss] = use(ltEq, stLoss);
  [ltBond, ltLoss] = use(ltBond, ltLoss); [ltEq, ltLoss] = use(ltEq, ltLoss);
  const allowanceUsed = Math.min(ltEq, RATES.allowance);
  const ltEqTaxable = ltEq - allowanceUsed;
  const base = stBond * slab + stEq * RATES.stcg + (ltBond + ltEqTaxable) * RATES.ltcg;
  return { stEq, stBond, ltEq, ltBond, allowanceUsed, allowanceLeft: RATES.allowance - allowanceUsed, taxable: stEq + stBond + ltBond + ltEqTaxable,
    tax: base * (1 + RATES.cess), lossCarried: stLoss + ltLoss };
}

export interface LotTax { lot: Lot; price: number | null; gain: number | null; long: boolean; ltDate: string; daysToLong: number; sellable: boolean; sellableOn: string;
  taxNow: number | null; taxIfLong: number | null; saving: number | null; bond: boolean }

/** For each open lot: gain at today's price, the extra tax if it were sold today, and what waiting for long-term would save. */
export function lotTaxes(items: Items): { rows: LotTax[]; fy: FY; base: TaxSum; gains: Gain[] } {
  const t = today(), fy = fyOf(t), c = cfg(items), slab = (c.taxSlab ?? 30) / 100, bonds = bondSyms(items);
  const gains = realised(items).filter((g) => g.date >= fy.start && g.date <= fy.end);
  const base = taxFor(gains, slab);
  const rows = openLots(items).map((l) => {
    const p = px(items, l.sym), bond = l.kind === "Bond" || bonds.has(l.sym), long = isLong(l.date, t), ltDate = longFrom(l.date);
    const sellableOn = addD(l.date, c.holdDays);
    if (p == null) return { lot: l, price: null, gain: null, long, ltDate, daysToLong: Math.max(0, diff(t, ltDate)), sellable: t >= sellableOn, sellableOn, taxNow: null, taxIfLong: null, saving: null, bond };
    const g: Gain = { sym: l.sym, qty: l.qty, buyDate: l.date, buyPrice: l.price, date: t, price: p, gain: (p - l.price) * l.qty, long, bond, days: diff(l.date, t) };
    const taxNow = taxFor([...gains, g], slab).tax - base.tax;
    const taxIfLong = long ? taxNow : taxFor([...gains, { ...g, long: true }], slab).tax - base.tax;
    return { lot: l, price: p, gain: g.gain, long, ltDate, daysToLong: Math.max(0, diff(t, ltDate)), sellable: t >= sellableOn, sellableOn, taxNow, taxIfLong, saving: taxNow - taxIfLong, bond };
  });
  return { rows, fy, base, gains };
}

export function fyList(items: Items): FY[] {
  const seen = new Map<string, FY>();
  for (const g of realised(items)) { const f = fyOf(g.date); seen.set(f.label, f); }
  const cur = fyOf(today()); seen.set(cur.label, cur);
  return [...seen.values()].sort((a, b) => (a.start < b.start ? 1 : -1));
}

/** Realised gains for one financial year as CSV, in the order the ITR capital gains schedule asks for them. */
export function taxCsv(items: Items, fy: FY) {
  const rows = realised(items).filter((g) => g.date >= fy.start && g.date <= fy.end);
  const head = ["Symbol", "Type", "Term", "Quantity", "Buy date", "Buy price", "Cost", "Sell date", "Sell price", "Sale value", "Days held", "Gain"];
  const out = rows.map((g) => [g.sym, g.bond ? "Bond" : "Equity", g.long ? "Long-term" : "Short-term", g.qty, g.buyDate, g.buyPrice.toFixed(2), (g.buyPrice * g.qty).toFixed(2),
    g.date, g.price.toFixed(2), (g.price * g.qty).toFixed(2), g.days, g.gain.toFixed(2)]);
  return [head, ...out].map((r) => r.map((v) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
}
