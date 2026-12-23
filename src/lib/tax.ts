// Capital gains estimates for Indian listed shares, ETFs and bonds.
// Rules as of FY 2026-27 (unchanged by Budget 2026): held more than 12 months = long-term.
// Listed equity: STCG 20%, LTCG 12.5% above ₹1.25 lakh a year. Listed bonds: STCG at your slab, LTCG 12.5%, no allowance.
// Salary and other income set the slab. New regime (default): 87A rebate up to ₹60,000 when total income is ₹12 lakh or less,
// with marginal relief just above; the rebate never covers tax on equity gains (sections 111A and 112A).
// 4% cess on top. Surcharge, STT, brokerage and carried-forward losses are left out: this is an estimate.
import { addD, addY, diff, today } from "./format";
import { all, cfg, openLots, px, unlockDate, type Items } from "./domain";
import type { Lot, Sell, Settings } from "./types";

export const RATES = { stcg: 0.2, ltcg: 0.125, allowance: 125000, cess: 0.04 };

type Band = [upTo: number, rate: number];
export const REGIMES = {
  new: { label: "New regime", stdDeduction: 75000, rebateLimit: 1200000, rebateMax: 60000,
    bands: [[400000, 0], [800000, 0.05], [1200000, 0.1], [1600000, 0.15], [2000000, 0.2], [2400000, 0.25], [Infinity, 0.3]] as Band[] },
  old: { label: "Old regime", stdDeduction: 50000, rebateLimit: 500000, rebateMax: 12500,
    bands: [[250000, 0], [500000, 0.05], [1000000, 0.2], [Infinity, 0.3]] as Band[] },
};
export type Regime = keyof typeof REGIMES;

/** How a user's income is taxed: worked out from their compensation, or the flat slab they picked before compensation was asked. */
export type TaxProfile = { kind: "income"; regime: Regime; income: number } | { kind: "flat"; rate: number };

export function taxProfile(c: Settings): TaxProfile {
  if (c.comp != null && c.comp > 0) {
    const regime: Regime = c.regime === "old" ? "old" : "new", R = REGIMES[regime];
    const income = Math.max(0, c.comp - (c.salaried !== false ? R.stdDeduction : 0) - (regime === "old" ? c.deductions || 0 : 0));
    return { kind: "income", regime, income };
  }
  return { kind: "flat", rate: (c.taxSlab ?? 30) / 100 };
}

const slabTax = (income: number, bands: Band[]) => {
  let tax = 0, from = 0;
  for (const [upTo, rate] of bands) { if (income <= from) break; tax += (Math.min(income, upTo) - from) * rate; from = upTo; }
  return tax;
};
/** The rate the next rupee of ordinary income (salary, bond short-term gains) is taxed at. */
export const marginalRate = (p: TaxProfile, extra = 0) => {
  if (p.kind === "flat") return p.rate;
  const x = p.income + extra;
  return REGIMES[p.regime].bands.find(([upTo]) => x < upTo)![1];
};

export interface IncomeTax { regime: Regime; income: number; slab: number; gross: number; rebate: number; tax: number; rebateRoom: number }
/** Tax on income alone, before any capital gains. */
export function incomeTax(p: TaxProfile): IncomeTax | null {
  if (p.kind === "flat") return null;
  const t = totalTax(p, 0, 0, 0), R = REGIMES[p.regime], gross = slabTax(p.income, R.bands);
  return { regime: p.regime, income: p.income, slab: marginalRate(p), gross, rebate: gross - t / (1 + RATES.cess), tax: t, rebateRoom: Math.max(0, R.rebateLimit - p.income) };
}

/** Total tax incl. cess on income plus gains already set off: ordinary (slab-rate) gains, equity short-term (111A), long-term taxable (112A and bonds). */
function totalTax(p: TaxProfile, ordinary: number, stEq: number, lt: number, ltExempt = 0) {
  if (p.kind === "flat") return (ordinary * p.rate + stEq * RATES.stcg + lt * RATES.ltcg) * (1 + RATES.cess);
  const R = REGIMES[p.regime], normal = p.income + ordinary, total = normal + stEq + lt + ltExempt;
  let slab = slabTax(normal, R.bands);
  const special = stEq * RATES.stcg + lt * RATES.ltcg;
  if (p.regime === "new") {
    // 87A: full rebate of slab tax up to the limit; just above it, slab tax can't exceed the income above the limit (marginal relief).
    if (total <= R.rebateLimit) slab -= Math.min(slab, R.rebateMax);
    else slab = Math.min(slab, total - R.rebateLimit);
    return (slab + special) * (1 + RATES.cess);
  }
  // Old regime: rebate covers slab tax and 111A, not 112A.
  let covered = slab + stEq * RATES.stcg;
  if (total <= R.rebateLimit) covered -= Math.min(covered, R.rebateMax);
  return (covered + lt * RATES.ltcg) * (1 + RATES.cess);
}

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

export interface TaxSum { stEq: number; stBond: number; ltEq: number; ltBond: number; allowanceUsed: number; allowanceLeft: number; taxable: number; tax: number; lossCarried: number; overRebate: boolean }

/** Sets losses off the way the law allows (short-term losses against any gain, long-term only against long-term), highest-taxed first. */
/** `tax` is the extra tax these gains add on top of the tax on income alone. */
export function taxFor(gains: Gain[], profile: TaxProfile = { kind: "flat", rate: 0.3 }): TaxSum {
  const slab = marginalRate(profile);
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
  const tax = totalTax(profile, stBond, stEq, ltBond + ltEqTaxable, allowanceUsed) - totalTax(profile, 0, 0, 0);
  const R = profile.kind === "income" ? REGIMES[profile.regime] : null;
  const overRebate = !!R && profile.kind === "income" && profile.income <= R.rebateLimit && profile.income + stEq + stBond + ltEq + ltBond > R.rebateLimit;
  return { stEq, stBond, ltEq, ltBond, allowanceUsed, allowanceLeft: RATES.allowance - allowanceUsed, taxable: stEq + stBond + ltBond + ltEqTaxable,
    tax, lossCarried: stLoss + ltLoss, overRebate };
}

export interface LotTax { lot: Lot; price: number | null; gain: number | null; long: boolean; ltDate: string; daysToLong: number; sellable: boolean; sellableOn: string;
  taxNow: number | null; taxIfLong: number | null; saving: number | null; bond: boolean }

/** For each open lot: gain at today's price, the extra tax if it were sold today, and what waiting for long-term would save. */
export function lotTaxes(items: Items): { rows: LotTax[]; fy: FY; base: TaxSum; gains: Gain[]; profile: TaxProfile } {
  const t = today(), fy = fyOf(t), c = cfg(items), slab = taxProfile(c), bonds = bondSyms(items);
  const gains = realised(items).filter((g) => g.date >= fy.start && g.date <= fy.end);
  const base = taxFor(gains, slab);
  const rows = openLots(items).map((l) => {
    const p = px(items, l.sym), bond = l.kind === "Bond" || bonds.has(l.sym), long = isLong(l.date, t), ltDate = longFrom(l.date);
    const sellableOn = unlockDate(items, l);
    if (p == null) return { lot: l, price: null, gain: null, long, ltDate, daysToLong: Math.max(0, diff(t, ltDate)), sellable: t >= sellableOn, sellableOn, taxNow: null, taxIfLong: null, saving: null, bond };
    const g: Gain = { sym: l.sym, qty: l.qty, buyDate: l.date, buyPrice: l.price, date: t, price: p, gain: (p - l.price) * l.qty, long, bond, days: diff(l.date, t) };
    const taxNow = taxFor([...gains, g], slab).tax - base.tax;
    const taxIfLong = long ? taxNow : taxFor([...gains, { ...g, long: true }], slab).tax - base.tax;
    return { lot: l, price: p, gain: g.gain, long, ltDate, daysToLong: Math.max(0, diff(t, ltDate)), sellable: t >= sellableOn, sellableOn, taxNow, taxIfLong, saving: taxNow - taxIfLong, bond };
  });
  return { rows, fy, base, gains, profile: slab };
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
