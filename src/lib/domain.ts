import { addD, addY, diff, fd, today } from "./format";
import type { Capital, DeskEvent, Idea, Item, Lot, Plan, Research, Sell, Settings, Stage, Trade } from "./types";

export type Items = Map<string, Item>;

export const all = <T extends Item>(items: Items, type: T["type"]) =>
  [...items.values()].filter((x): x is T => x.type === type);

export const cfg = (items: Items): Settings =>
  Object.assign({ id: "settings", type: "settings", holdDays: 60, validDays: 1, capital: 0, maxPct: 10 }, items.get("settings") || {}) as Settings;

export const openLots = (items: Items) =>
  all<Lot>(items, "lot").filter((l) => l.qty > 0).sort((a, b) => (a.date < b.date ? -1 : 1));

export const px = (items: Items, sym: string) => {
  const p = items.get("px_" + sym);
  return p && p.type === "px" ? p.ltp : null;
};

/** Latest buy of a stock among the shares still held. */
export const lastBuy = (items: Items, sym: string) =>
  openLots(items).reduce<string | null>((a, l) => (l.sym === sym && (!a || l.date > a) ? l.date : a), null);

/** First day any share of a stock can be sold. The hold runs from its latest buy, so buying more locks the shares already held again. */
export const unlockDate = (items: Items, l: Pick<Lot, "sym" | "date">) => addD(lastBuy(items, l.sym) || l.date, cfg(items).holdDays);

/** Lock dates (`el`, `left`, `held`, `ok`) are for the whole stock; the long-term tax date (`lt`, `ltcg`) is for this lot. */
export function lotInfo(items: Items, l: Pick<Lot, "sym" | "date">) {
  const t = today(), last = lastBuy(items, l.sym) || l.date;
  const el = unlockDate(items, l), lt = addD(addY(l.date, 1), 1);
  return { last, el, lt, left: diff(t, el), held: diff(last, t), ok: t >= el, ltcg: t >= lt };
}

/** What buying more of a stock today does to the shares already held: null when there is no hold rule or none are held. */
export function relock(items: Items, sym: string) {
  const c = cfg(items), lots = openLots(items).filter((l) => l.sym === sym);
  if (!(c.holdDays > 0) || !lots.length) return null;
  const i = lotInfo(items, lots[0]);
  return { held: lots.reduce((a, l) => a + l.qty, 0), free: i.ok, from: i.el, to: addD(today(), c.holdDays) };
}

export const STAGES: Stage[] = ["Planned", "Pre-cleared", "Order entered", "Executed"];
const OLD: Record<string, Stage> = { Requested: "Planned", Approved: "Pre-cleared", Rejected: "Cancelled", Expired: "Planned" };
export function tradeInfo(c: Trade) {
  const st = (OLD[c.status] || c.status || "Planned") as Stage;
  const pre = c.preDate || c.apprDate;
  const lapsed = (st === "Pre-cleared" || st === "Order entered") && !!pre && pre < today();
  return { st, lapsed, pre };
}
export const isOpen = (st: Stage) => st === "Planned" || st === "Pre-cleared" || st === "Order entered";
/** Stages for this desk: without pre-clearance the Pre-cleared step is skipped. */
export const stagesFor = (preclear = true): Stage[] => (preclear ? STAGES : STAGES.filter((s) => s !== "Pre-cleared"));
export const nextStage = (st: Stage, preclear = true) => { const s = stagesFor(preclear); const i = s.indexOf(st); return i < 0 ? s[1] : s[i + 1]; };
export const nextLabel = (st: Stage, preclear = true) => { const nx = nextStage(st, preclear); return nx === "Executed" ? "Executed" : "→ " + nx; };
export const needsPreclear = (items: Items) => cfg(items).preclear !== false;

/** Shares of a stock that can be sold on a date: all of them once the hold from the latest buy is over, otherwise none. */
export function eligibleQty(items: Items, sym: string, date: string) {
  const c = cfg(items), lots = openLots(items).filter((l) => l.sym === sym);
  // For a sale being recorded late, buys made after it neither count as held nor restart its hold.
  const then = lots.filter((l) => l.date <= date), last = then.at(-1)?.date;
  const qty = then.reduce((a, l) => a + l.qty, 0), next = last ? addD(last, c.holdDays) : null;
  return next && date < next ? { ok: 0, lock: qty, next } : { ok: qty, lock: 0, next: null };
}

/** Matches a sale against open lots oldest first. Returns the writes to make and any unmatched quantity. */
export function fifoSell(items: Items, a: { sym: string; qty: number; price: number; date: string; nifty?: number | null; ref?: string; tids?: string[] }) {
  let left = a.qty;
  const writes: Item[] = [];
  for (const l of openLots(items).filter((l) => l.sym === a.sym && l.date <= a.date)) {
    if (left <= 0) break;
    const q = Math.min(l.qty, left);
    left -= q;
    writes.push({ type: "sell", id: "", sym: a.sym, qty: q, price: a.price, date: a.date, buyPrice: l.price, buyDate: l.date,
      niftyBuy: l.nifty || null, niftySell: a.nifty || null, ref: a.ref || "", tids: a.tids || [] } as Sell);
    writes.push({ ...l, qty: +(l.qty - q).toFixed(4) });
  }
  return { writes, left };
}

export interface UpcomingEvent { date: string; sym?: string; kind: string; note?: string; auto?: boolean; id?: string; /** Date not confirmed yet. */ expected?: boolean }
export function events(items: Items): UpcomingEvent[] {
  const out: UpcomingEvent[] = [], t = today(), c = cfg(items);
  const seen = new Set<string>();
  for (const l of openLots(items)) {
    const i = lotInfo(items, l);
    if (!i.ok && !seen.has(l.sym)) {
      seen.add(l.sym);
      out.push({ date: i.el, sym: l.sym, kind: "Sell-eligible", auto: true, note: `All ${eligibleQty(items, l.sym, t).lock} sh come out of the ${c.holdDays}-day lock (last bought ${fd(i.last)})` });
    }
    if (!i.ltcg) out.push({ date: i.lt, sym: l.sym, kind: "Long-term", auto: true, note: `${l.qty} sh cross 12 months: gains taxed as LTCG instead of STCG` });
  }
  const own = all<DeskEvent>(items, "event");
  out.push(...own);
  // Dates from the research cards, unless the user already has the same event.
  const has = (sym: string, kind: string) => own.some((e) => e.sym === sym && e.kind === kind && e.date >= t);
  for (const r of all<Research>(items, "research")) {
    if (r.results?.date && !has(r.sym, "Results")) out.push({ date: r.results.date, sym: r.sym, kind: "Results", auto: true, expected: !r.results.confirmed, note: [r.results.confirmed ? "" : "Expected, not confirmed", r.results.note].filter(Boolean).join(" · ") || "Quarterly results" });
    if (r.exDiv?.date && !has(r.sym, "Ex-dividend")) out.push({ date: r.exDiv.date, sym: r.sym, kind: "Ex-dividend", auto: true, note: r.exDiv.note });
  }
  return out.filter((e) => e.date >= t).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export const planBought = (items: Items, sym: string) =>
  all<Lot>(items, "lot").filter((l) => l.sym === sym).reduce((a, l) => a + (l.orig || l.qty), 0);

export const plan = (items: Items) => items.get("plan") as Plan | undefined;

export function kpis(items: Items) {
  const lots = openLots(items), c = cfg(items);
  // One entry per stock, since a stock's shares unlock together.
  const stocks = [...new Map(lots.map((l) => [l.sym, l])).values()];
  const locked = stocks.filter((l) => !lotInfo(items, l).ok);
  const pending = all<Trade>(items, "clr").filter((x) => isOpen(tradeInfo(x).st));
  const next = locked.map((l) => ({ l, i: lotInfo(items, l) })).sort((a, b) => a.i.left - b.i.left)[0];
  let inv = 0, val = 0, miss = 0;
  for (const l of lots) { inv += l.qty * l.price; const p = px(items, l.sym); if (p) val += l.qty * p; else { val += l.qty * l.price; miss++; } }
  return { lots, stocks, locked, pending, next, inv, val, miss, holdDays: c.holdDays };
}

export const IDEA_STATUS: Idea["status"][] = ["Watching", "Ready", "Bought", "Dropped"];
export const KINDS = ["Stock", "Bond", "IPO"] as const;

/** Money set aside for investing, and where it sits now. */
export function capitalInfo(items: Items) {
  const P = plan(items), c = cfg(items);
  let entries = all<Capital>(items, "capital").sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const base = P?.budget || c.capital || 0;
  const virtualBase = !entries.length && base > 0;
  if (virtualBase) entries = [{ id: "", type: "capital", date: P?.created || today(), amount: base, note: "Starting capital" }];
  const isOut = (e: Capital) => e.kind === "withdraw";
  const logged = entries.reduce((a, e) => a + (isOut(e) ? (e.done ? -e.amount : 0) : e.amount || 0), 0);
  const upcoming = entries.filter((e) => isOut(e) && !e.done).sort((a, b) => ((a.by || "") < (b.by || "") ? -1 : 1));
  const reserved = upcoming.reduce((a, e) => a + e.amount, 0);
  const invested = openLots(items).reduce((a, l) => a + l.qty * l.price, 0);
  const realised = all<Sell>(items, "sell").reduce((a, s) => a + (s.price - s.buyPrice) * s.qty, 0);
  // Idle cash read from Zerodha on the last Kite sync.
  const ks = items.get("kite_sync") as unknown as { cash?: number; cashAt?: string } | undefined;
  const zerodhaCash = typeof ks?.cash === "number" ? ks.cash : null;
  const zerodhaAt = zerodhaCash != null ? ks?.cashAt || null : null;
  const actual = zerodhaCash != null ? invested + zerodhaCash : null;
  // Money sitting in Zerodha beyond what was logged counts as new money for the plan, without an "Add money" entry.
  // (Only upward: money taken out of Zerodha is logged with "Take out", so a transfer in flight never shrinks the plan.)
  const found = actual != null && actual - realised - logged > 100 ? actual - realised - logged : 0;
  if (found) entries = [...entries, { id: "", type: "capital", date: (zerodhaAt || today()).slice(0, 10), amount: found, note: "Idle cash in Zerodha (from Kite sync)" }];
  const total = logged + found;
  const planned = (P?.items || []).reduce((a, i) => a + Math.max(0, i.qty - planBought(items, i.sym)) * (i.entryHigh || 0), 0);
  const budget = P?.budget || 0;
  const forPlan = total - reserved;
  const gap = P ? forPlan - budget : 0;
  const waiting = Math.max(0, gap);
  // Cash the desk expects (entries minus what's invested). Zerodha's idle cash is shown beside it, not mixed in,
  // so new money that hasn't been transferred yet still counts as yours and shows up as "to move into Zerodha".
  const cash = total + realised - invested;
  const toFund = zerodhaCash != null ? Math.max(0, Math.max(cash, planned + reserved) - zerodhaCash) : 0;
  const spare = Math.max(0, cash - planned - waiting - reserved);
  let run = 0;
  const withdrawals = upcoming.map((e) => { run += e.amount; return { e, days: e.by ? diff(today(), e.by) : null, fromCash: Math.min(e.amount, Math.max(0, cash - (run - e.amount))), needsSelling: Math.max(0, run - Math.max(0, cash)) - Math.max(0, run - e.amount - Math.max(0, cash)) }; });
  return { entries, virtualBase, total, found, invested, realised, planned, waiting, cash, spare, budget, reserved, withdrawals, gap, zerodhaCash, zerodhaAt, actual, toFund };
}

/** Calendar quarter (Jan-Mar, Apr-Jun, ...) that holds a date: start and end, as YYYY-MM-DD. Same boundaries as Indian financial-year quarters. */
export function quarterOf(date: string) {
  const y = +date.slice(0, 4), q = Math.floor((+date.slice(5, 7) - 1) / 3);
  const start = `${y}-${String(q * 3 + 1).padStart(2, "0")}-01`;
  const end = addD(q === 3 ? `${y + 1}-01-01` : `${y}-${String(q * 3 + 4).padStart(2, "0")}-01`, -1);
  return { start, end, next: addD(end, 1), label: `${["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"][q]} ${y}` };
}

/** Trades counted against the firm's quarterly limit: one per stock, direction and day. Imported holdings with approximate dates don't count. */
export function tradeCount(items: Items, on = today()) {
  const c = cfg(items), q = quarterOf(on), keys = new Set<string>();
  const add = (side: string, sym: string, date?: string | null) => { if (date && date >= q.start && date <= q.end) keys.add(`${side}|${sym}|${date}`); };
  for (const l of all<Lot>(items, "lot")) if (!l.dateApprox) add("Buy", l.sym, l.date);
  for (const x of all<Sell>(items, "sell")) add("Sell", x.sym, x.date);
  for (const t of all<Trade>(items, "clr")) if (tradeInfo(t).st === "Executed") add(t.side === "Sell" ? "Sell" : "Buy", t.sym, t.execDate);
  const open = all<Trade>(items, "clr").filter((t) => isOpen(tradeInfo(t).st)).length;
  const cap = c.tradeCap && c.tradeCap > 0 ? c.tradeCap : 0;
  return { cap, used: keys.size, left: cap ? Math.max(0, cap - keys.size) : Infinity, open, ...q };
}
