// Portfolio health: sector weights, concentration, overlap and a market-fall estimate. Pure functions over the desk's items.
import { cfg, lotInfo, openLots, px, type Items } from "./domain";
import { assetOf, baseSym, BONDS, CASHLIKE, FUNDS, GOLD, GROUPS, NIFTY_SECTORS, NIFTY_TOP, TRUSTS, UNKNOWN, type AssetKind } from "./sectors";

/** What /api/market/health knows about a symbol. `beta` = how far it tends to move when the Nifty moves 1%. */
export interface Facts { sector: string | null; fund?: boolean; beta: number | null }
export type FactMap = Record<string, Facts>;

export interface Holding {
  sym: string; value: number; weight: number; kind: AssetKind; sector: string;
  beta: number; betaKnown: boolean; /** Part of the value still inside the holding period. */ lockedValue: number; priced: boolean;
}
export interface SectorRow { sector: string; weight: number; nifty: number | null; parts: { sym: string; weight: number; via?: boolean }[] }
export type Tone = "ok" | "warn" | "hot";
export interface Check { id: string; tone: Tone; title: string; detail: string }

const NOT_SECTORS = new Set([GOLD, BONDS, CASHLIKE, TRUSTS, FUNDS, UNKNOWN]);
/** Used when a symbol has too little price history to measure. */
const DEFAULT_BETA: Record<AssetKind, number> = { stock: 1, nifty: 1, fund: 1, gold: 0, bond: 0, cash: 0, trust: 0.5 };
const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);

export function holdings(items: Items, facts: FactMap): Holding[] {
  const by = new Map<string, Holding>();
  for (const l of openLots(items)) {
    const p = px(items, l.sym), v = l.qty * (p ?? l.price);
    let h = by.get(l.sym);
    if (!h) {
      const f = facts[l.sym], a = assetOf(l.sym, l.kind, f?.fund);
      const fixed = a.kind === "nifty" || a.kind === "bond" || a.kind === "cash", known = !fixed && f?.beta != null;
      h = { sym: l.sym, value: 0, weight: 0, kind: a.kind, sector: a.sector ?? f?.sector ?? UNKNOWN, beta: known ? f!.beta! : DEFAULT_BETA[a.kind], betaKnown: fixed || known, lockedValue: 0, priced: p != null };
      by.set(l.sym, h);
    }
    h.value += v;
    if (!lotInfo(items, l).ok) h.lockedValue += v;
  }
  const rows = [...by.values()], total = sum(rows, (r) => r.value) || 1;
  for (const r of rows) r.weight = (r.value / total) * 100;
  return rows.sort((a, b) => b.value - a.value);
}

/** Weight per sector. A Nifty 50 fund is split into the sectors it holds, because that is what the money is really in. */
export function sectorRows(rows: Holding[]): SectorRow[] {
  const m = new Map<string, SectorRow>();
  const add = (sector: string, sym: string, weight: number, via?: boolean) => {
    let r = m.get(sector);
    if (!r) m.set(sector, (r = { sector, weight: 0, nifty: NIFTY_SECTORS[sector] ?? null, parts: [] }));
    r.weight += weight; r.parts.push({ sym, weight, via });
  };
  const niftyTotal = sum(Object.values(NIFTY_SECTORS), (x) => x);
  for (const h of rows) {
    if (h.kind === "nifty") for (const [s, w] of Object.entries(NIFTY_SECTORS)) add(s, h.sym, (h.weight * w) / niftyTotal, true);
    else add(h.sector, h.sym, h.weight);
  }
  for (const r of m.values()) r.parts.sort((a, b) => b.weight - a.weight);
  return [...m.values()].sort((a, b) => b.weight - a.weight);
}

/** Companies held directly and again inside a Nifty 50 fund (only the index's ten largest are known). */
export function throughFunds(rows: Holding[]) {
  const fund = sum(rows.filter((r) => r.kind === "nifty"), (r) => r.weight);
  if (!fund) return [];
  return rows.filter((r) => NIFTY_TOP[baseSym(r.sym)]).map((r) => { const via = (fund * NIFTY_TOP[baseSym(r.sym)]) / 100; return { sym: r.sym, direct: r.weight, via, total: r.weight + via }; })
    .sort((a, b) => b.total - a.total);
}
/** Two or more companies of one business group. */
export function groupRows(rows: Holding[]) {
  return Object.entries(GROUPS).map(([group, syms]) => { const r = rows.filter((x) => syms.includes(baseSym(x.sym))); return { group, syms: r.map((x) => x.sym), weight: sum(r, (x) => x.weight) }; })
    .filter((g) => g.syms.length > 1).sort((a, b) => b.weight - a.weight);
}

/** How many equal-sized stocks would be this concentrated (1 / sum of squared shares), among single stocks only. */
export function effectiveCount(rows: Holding[]) {
  const s = rows.filter((r) => r.kind === "stock"), t = sum(s, (r) => r.value);
  return t ? 1 / sum(s, (r) => (r.value / t) ** 2) : 0;
}

export function stress(rows: Holding[], fall: number) {
  const parts = rows.map((r) => ({ sym: r.sym, weight: r.weight, beta: r.beta, betaKnown: r.betaKnown, loss: Math.min(r.value, Math.max(-r.value, r.value * r.beta * (fall / 100))) })).sort((a, b) => b.loss - a.loss);
  const value = sum(rows, (r) => r.value), loss = sum(parts, (p) => p.loss);
  return { value, loss, after: value - loss, pct: value ? (loss / value) * 100 : 0, parts, locked: sum(rows, (r) => r.lockedValue), guessed: rows.filter((r) => !r.betaKnown).map((r) => r.sym) };
}

const p0 = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}%`;
const names = (a: string[], max = 4) => a.length <= max ? a.join(", ") : `${a.slice(0, max).join(", ")} and ${a.length - max} more`;

export function checks(items: Items, rows: Holding[]): Check[] {
  if (!rows.length) return [];
  const out: Check[] = [], limit = cfg(items).maxPct || 10, total = sum(rows, (r) => r.value);
  const stocks = rows.filter((r) => r.kind === "stock"), small = stocks.length < 8;
  /** A stock sitting right at the limit isn't worth a warning. */
  const isOver = (w: number) => w > limit + 0.5;
  const rupees = (v: number) => "₹" + Math.round(v).toLocaleString("en-IN");

  // One company too big. Funds are baskets, so the limit doesn't apply to them.
  if (stocks.length) {
    const over = stocks.filter((r) => isOver(r.weight)), top = stocks[0];
    out.push(over.length ? {
      id: "single", tone: small || top.weight < limit * 1.5 ? "warn" : "hot",
      title: over.length === 1 ? `${top.sym} is ${p0(top.weight)} of your portfolio` : `${over.length} stocks are above your ${limit}% limit`,
      detail: (over.length === 1 ? `Your limit is ${limit}% per stock, so it is about ${rupees(top.value - (limit / 100) * total)} over.` : `${names(over.map((r) => `${r.sym} ${p0(r.weight)}`))}.`)
        + ` If ${top.sym} alone fell 30%, the whole portfolio would lose ${p0(top.weight * 0.3)}.`
        + (small ? " With only a few stocks each one is bound to be large. Adding more brings this down." : ""),
    } : { id: "single", tone: "ok", title: `No stock is above your ${limit}% limit`, detail: `The largest is ${top.sym} at ${p0(top.weight)}.` });
  }

  const sectors = sectorRows(rows).filter((s) => !NOT_SECTORS.has(s.sector));
  if (sectors.length) {
    const gap = (s: SectorRow) => s.weight - (s.nifty ?? 0);
    const heavy = sectors.filter((s) => s.weight > (small ? 25 : 20) && gap(s) > 10).sort((a, b) => gap(b) - gap(a))[0], big = sectors[0];
    const versus = (s: SectorRow) => (s.nifty != null ? `The Nifty 50 has ${p0(s.nifty)} there.` : "It is not a separate sector in the Nifty 50.");
    out.push(heavy ? {
      id: "sector", tone: gap(heavy) > 25 && !small ? "hot" : "warn", title: `${heavy.sector} is ${p0(heavy.weight)} of your portfolio`,
      detail: `${versus(heavy)} Bad news for the sector would hit ${names(heavy.parts.filter((x) => !x.via).map((x) => x.sym))}${heavy.parts.filter((x) => !x.via).length > 1 ? " together" : ""}.`,
    } : { id: "sector", tone: "ok", title: `Largest sector: ${big.sector} at ${p0(big.weight)}`, detail: `${versus(big)}` });
  }

  if (stocks.length >= 8) {
    const eff = effectiveCount(rows), five = sum(rows.filter((r) => r.kind === "stock").slice(0, 5), (r) => r.weight);
    const thin = eff < 8;
    out.push({ id: "spread", tone: thin ? "warn" : "ok", title: `${stocks.length} stocks, spread like ${Math.round(eff)} equal ones`,
      detail: `Your five largest stocks hold ${p0(five)} of the money, so ${thin ? "they decide most of the result." : "no small set decides the whole result."}` });
    const tiny = stocks.filter((r) => r.weight < 1), tw = sum(tiny, (r) => r.weight);
    if (tiny.length >= 5) out.push({ id: "tail", tone: tiny.length >= 10 ? "warn" : "ok", title: `${tiny.length} stocks are under 1% each`,
      detail: `Together they are ${p0(tw)} of the portfolio. Even if one doubled, you would gain less than 1%, yet each still needs watching.` });
  }

  const twice = throughFunds(rows), funds = rows.filter((r) => r.kind === "nifty"), groups = groupRows(rows).filter((g) => g.weight >= 5);
  if (funds.length > 1) out.push({ id: "samefund", tone: "warn", title: `${funds.length} funds track the same index`, detail: `${names(funds.map((r) => r.sym))} all hold the Nifty 50, so owning more than one adds no spread.` });
  if (twice.length) {
    const t = twice[0], crossed = twice.filter((x) => !isOver(x.direct) && isOver(x.total));
    out.push({ id: "overlap", tone: crossed.length ? "warn" : "ok", title: `You own ${twice.length === 1 ? t.sym : `${twice.length} companies`} twice`,
      detail: `${names(funds.map((r) => r.sym))} also holds ${names(twice.map((x) => x.sym))}. Counting both, ${t.sym} is ${p0(t.total)} of your money instead of ${p0(t.direct)}${crossed.length ? `, and ${names(crossed.map((x) => x.sym))} ${crossed.length === 1 ? "goes" : "go"} above your ${limit}% limit` : ""}.` });
  }
  if (groups.length) out.push({ id: "groups", tone: groups[0].weight > Math.max(20, limit * 1.5) ? "warn" : "ok", title: `${groups[0].group} group: ${groups[0].syms.length} companies, ${p0(groups[0].weight)}`,
    detail: `${groups.map((g) => `${g.group}: ${names(g.syms)} (${p0(g.weight)})`).join(". ")}. Shares of one group often fall together on group news.` });

  const order: Record<Tone, number> = { hot: 0, warn: 1, ok: 2 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}

/** Beta from weekly closes against the Nifty, pulled a third of the way to 1 for shares because short histories overshoot. */
export function betaOf(stock: Map<string, number>, index: Map<string, number>, shrink: boolean): number | null {
  const weeks = [...index.keys()].filter((w) => stock.has(w)).sort(), a: number[] = [], b: number[] = [];
  for (let i = 1; i < weeks.length; i++) {
    const x = index.get(weeks[i])! / index.get(weeks[i - 1])! - 1, y = stock.get(weeks[i])! / stock.get(weeks[i - 1])! - 1;
    // A jump this large in a week is nearly always a demerger or a bad print, not the market.
    if (Math.abs(y) < 0.35) { a.push(x); b.push(y); }
  }
  if (a.length < 26) return null;
  const mx = sum(a, (v) => v) / a.length, my = sum(b, (v) => v) / b.length;
  let cov = 0, va = 0;
  a.forEach((x, i) => { cov += (x - mx) * (b[i] - my); va += (x - mx) ** 2; });
  if (!va) return null;
  const raw = cov / va;
  return +Math.min(2.5, Math.max(-0.5, shrink ? raw * 0.67 + 0.33 : raw)).toFixed(2);
}
