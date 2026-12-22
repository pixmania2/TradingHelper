// How Claude's calls turned out against the Nifty 50.
//
// The runs overwrite the latest review each time, so the app keeps its own copy of every call (a 'call' row)
// the first time it sees it. Scoring then works from those rows and daily closing prices:
//  - Buy and Add are right when the stock beats the Nifty; Trim, Exit, Sell and Avoid are right when it lags.
//  - A call with a buy range starts on the first close at or under the top of that range, not before.
//    Wait and Watch are the same thing: a buy that only counts once its range is reached.
//  - A call ends when the opposite call is made on the same stock; otherwise it runs to today.
import { all, plan, type Items } from "./domain";
import { addD, diff, today } from "./format";
import { closer, NIFTY, type Series } from "./returns";
import type { Advice, CallRec, Decision, Idea, Lot, Sell } from "./types";

/** Calls younger than this are shown but not judged. */
export const JUDGE_DAYS = 30;
/** The same call made again within this many days is one call, not two. */
const REPEAT_DAYS = 90;

/** One fixed id per recommendation, so a later run (and the scorecard) can find the answer. */
export const decisionId = (src: Decision["src"], sym: string, call: string, recDate: string) =>
  `dec_${src}_${sym}_${call}_${recDate}`.replace(/[^A-Za-z0-9_-]/g, "-");
const callId = (src: CallRec["src"], sym: string, call: string, since: string) =>
  `call_${src}_${sym}_${call}_${since}`.replace(/[^A-Za-z0-9_-]/g, "-");

const UP = ["Buy", "Add"], DIP = ["Wait", "Watch"], DOWN = ["Sell", "Trim", "Exit", "Avoid"];
type Dir = "up" | "down";
const dirOf = (call: string): Dir | null => (UP.includes(call) || DIP.includes(call) ? "up" : DOWN.includes(call) ? "down" : null);

/** Funds that simply hold the Nifty 50: they can't beat it, so they are listed but not scored. */
const INDEX_FUNDS = new Set(["NIFTYBEES", "SETFNIF50", "NIFTYIETF", "HDFCNIFTY", "NIFTY1", "UTINIFTETF", "NIFTYETF", "AXISNIFTY"]);

/** Reads "₹1,560–1,600" (or "at ₹540–600" inside a sentence) when a call has no separate range fields. */
function rangeIn(text: string | undefined, sentence = false): { entryLow?: number; entryHigh?: number } {
  const m = (text || "").match(sentence ? /\bat ₹\s?([\d,.]+)\s?[–-]\s?₹?\s?([\d,]+(?:\.\d+)?)/ : /₹?\s?([\d,.]+)\s?[–-]\s?₹?\s?([\d,]+(?:\.\d+)?)/);
  if (!m) return {};
  const lo = parseFloat(m[1].replace(/,/g, "")), hi = parseFloat(m[2].replace(/,/g, ""));
  return lo > 0 && hi >= lo && hi < lo * 1.5 ? { entryLow: lo, entryHigh: hi } : {};
}

/** Every call visible on the desk right now, as rows to keep. */
export function currentCalls(items: Items): CallRec[] {
  const out = new Map<string, CallRec>();
  const add = (r: Omit<CallRec, "id" | "type">) => {
    if (!r.sym || !r.since || !dirOf(r.call)) return;
    const id = callId(r.src, r.sym, r.call, r.since);
    if (!out.has(id)) out.set(id, { id, type: "call", ...r });
  };
  const P = plan(items), a = items.get("advice_latest") as Advice | undefined;
  for (const x of a?.actions || []) {
    const buy = dirOf(x.call) === "up", pi = buy ? P?.items?.find((i) => i.sym === x.sym) : undefined;
    const own = x.entryHigh ? { entryLow: x.entryLow, entryHigh: x.entryHigh } : rangeIn(x.price);
    const range = !buy ? {} : own.entryHigh ? own : pi?.entryHigh ? { entryLow: pi.entryLow, entryHigh: pi.entryHigh } : rangeIn(x.reason, true);
    add({ src: "call", sym: x.sym, call: x.call, since: x.since || a!.date, reason: x.reason, ...range, target: buy ? x.target ?? pi?.target ?? undefined : undefined });
  }
  for (const x of a?.ideas || []) add({ src: "newidea", sym: x.sym, call: "Buy", since: x.since || a!.date, reason: x.why, entryLow: x.entryLow, entryHigh: x.entryHigh, target: x.target });
  for (const i of all<Idea>(items, "idea")) if (i.review) add({ src: "review", sym: i.sym, call: i.review.verdict, since: i.review.date, reason: i.review.notes, ...(dirOf(i.review.verdict) === "up" ? rangeIn(i.review.notes, true) : {}) });
  // Answers outlive the review they belong to, so they fill in calls that are already gone from it.
  for (const d of all<Decision>(items, "decision")) add({ src: d.src, sym: d.sym, call: d.call, since: d.recDate });
  // Buys made from the plan before calls were kept: counted from the day of the first purchase.
  if (P?.created) for (const i of P.items || []) {
    const first = all<Lot>(items, "lot").filter((l) => l.sym === i.sym && !l.dateApprox && l.date >= P.created!).map((l) => l.date).sort()[0];
    if (!first) continue;
    const known = [...out.values(), ...all<CallRec>(items, "call")].some((r) => r.sym === i.sym && UP.includes(r.call) && r.src !== "plan" && r.since <= first);
    if (!known) add({ src: "plan", sym: i.sym, call: "Buy", since: first, reason: i.thesis, target: i.target ?? undefined });
  }
  return [...out.values()];
}

/** Calls on the desk that have no row yet. */
export const newCalls = (items: Items) => currentCalls(items).filter((r) => !items.has(r.id));

export type Answer = "acted" | "accepted" | "rejected" | "none";
export interface Scored {
  id: string; sym: string; call: string; since: string; reason?: string; target?: number; entryLow?: number; entryHigh?: number;
  dir: Dir; answer: Answer; why?: string;
  state: "scored" | "early" | "waiting" | "index" | "noprice";
  /** First and last day measured. */ start?: string; end?: string; ended: boolean; days: number;
  from?: number; to?: number; stock?: number; nifty?: number;
  /** Percentage points better than the Nifty (for sells: how much the stock lagged it). */ edge?: number;
  hitTarget?: boolean;
}

interface Merged extends CallRec { dir: Dir; start: string | null; end?: string; ids: string[] }

export function scoreCalls(items: Items, series: Series): Scored[] {
  const t = today(), nf = closer(series[NIFTY]), haveNifty = !!series[NIFTY]?.length;
  const recs = new Map<string, CallRec>();
  for (const r of [...all<CallRec>(items, "call"), ...currentCalls(items)]) if (!recs.has(r.id) && dirOf(r.call)) recs.set(r.id, r);

  /** The day a call can first be acted on: straight away, or once the price is in its buy range. */
  const startOf = (r: CallRec): string | null => {
    const rows = series[r.sym] || [];
    if (dirOf(r.call) === "down") return r.since;
    if (!r.entryHigh) return DIP.includes(r.call) ? null : r.since;
    if (!rows.length) return null;
    const c = closer(rows)(r.since);
    if (c != null && c <= r.entryHigh) return r.since;
    return rows.find(([d, v]) => d > r.since && v <= r.entryHigh!)?.[0] ?? null;
  };

  const out: Merged[] = [];
  const bySym = new Map<string, CallRec[]>();
  for (const r of recs.values()) bySym.set(r.sym, [...(bySym.get(r.sym) || []), r]);
  for (const list of bySym.values()) {
    // On the same day a firm call comes before a "wait for a dip" one.
    list.sort((a, b) => (a.since !== b.since ? (a.since < b.since ? -1 : 1) : +DIP.includes(a.call) - +DIP.includes(b.call)));
    let cur: Merged | null = null;
    for (const r of list) {
      const dir = dirOf(r.call)!, start = startOf(r), next: Merged = { ...r, dir, start, ids: [r.id] };
      if (cur && cur.dir === dir && diff(cur.since, r.since) <= REPEAT_DAYS) {
        // Made again: keep whichever could be acted on first, with the answers to both.
        const ids: string[] = [...cur.ids, r.id];
        if (cur.start && (!start || cur.start <= start)) { cur.ids = ids; cur.target ??= r.target; }
        else { out.pop(); next.ids = ids; next.target ??= cur.target; next.reason ??= cur.reason; cur = next; out.push(cur); }
        continue;
      }
      // A "wait" says nothing new about a sell call; only a firm opposite call ends one.
      if (cur && cur.dir !== dir) {
        if (DIP.includes(r.call)) { out.push(next); continue; }
        if (cur.start && cur.start >= r.since) cur.start = null;
        cur.end = r.since;
      }
      cur = next; out.push(cur);
    }
  }

  const decisions = all<Decision>(items, "decision"), lots = all<Lot>(items, "lot"), sells = all<Sell>(items, "sell");
  return out.map((m): Scored => {
    const end = m.end || t;
    const ds = decisions.filter((d) => m.ids.includes(callId(d.src, d.sym, d.call, d.recDate))).sort((a, b) => (a.date < b.date ? 1 : -1));
    const did = m.dir === "up" ? lots.some((l) => l.sym === m.sym && !l.dateApprox && l.date >= m.since && l.date <= end)
      : m.call !== "Avoid" && sells.some((s) => s.sym === m.sym && s.date >= m.since && s.date <= end);
    const answer: Answer = did ? "acted" : ds[0]?.status || "none";
    const base = { id: m.id, sym: m.sym, call: m.call, since: m.since, reason: m.reason, target: m.target, entryLow: m.entryLow, entryHigh: m.entryHigh, dir: m.dir, answer,
      why: answer === "rejected" ? [ds[0].reason, ds[0].detail].filter(Boolean).join(". ") : undefined, ended: !!m.end, end, days: 0 };
    if (INDEX_FUNDS.has(m.sym)) return { ...base, state: "index" };
    const rows = series[m.sym];
    if (!rows?.length || !haveNifty) return { ...base, state: "noprice" };
    if (!m.start) return { ...base, state: "waiting" };
    const close = closer(rows), from = close(m.start)!, to = close(end)!, n0 = nf(m.start)!, n1 = nf(end)!;
    const stock = (to / from - 1) * 100, nifty = (n1 / n0 - 1) * 100, days = diff(m.start, end);
    return { ...base, start: m.start, days, from, to, stock, nifty, edge: m.dir === "up" ? stock - nifty : nifty - stock,
      hitTarget: m.dir === "up" && !!m.target && rows.some(([d, v]) => d >= m.start! && d <= end && v >= m.target!),
      state: m.end || days >= JUDGE_DAYS ? "scored" : "early" };
  }).sort((a, b) => (a.since < b.since ? 1 : a.since > b.since ? -1 : a.sym < b.sym ? -1 : 1));
}

export interface Tally { n: number; right: number; edge: number | null }
/** Calls made today have no result yet, so they are left out. */
export function tally(list: Scored[]): Tally {
  const l = list.filter((x) => x.edge != null && x.days > 0);
  return { n: l.length, right: l.filter((x) => x.edge! > 0).length, edge: l.length ? l.reduce((a, x) => a + x.edge!, 0) / l.length : null };
}

/** Symbols and the first date the scorecard needs prices for. */
export function priceNeeds(items: Items): { syms: string[]; from: string | null } {
  const recs = [...all<CallRec>(items, "call"), ...currentCalls(items)];
  if (!recs.length) return { syms: [], from: null };
  return { syms: [...new Set(recs.map((r) => r.sym))].sort(), from: recs.reduce((a, r) => (r.since < a ? r.since : a), today()) };
}

/** The first day a call still too young to judge becomes old enough. */
export const firstVerdict = (list: Scored[]) => list.filter((x) => x.state === "early").map((x) => addD(x.start!, JUDGE_DAYS)).sort()[0] || null;
