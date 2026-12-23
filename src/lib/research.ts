// Research cards and the IPO calendar: pure functions that gather what the desk already knows.
import { all, cfg, events, openLots, plan, px, type Items } from "./domain";
import { addD, diff, today } from "./format";
import type { Advice, Evidence, Idea, Ipo, Ipos, PlanItem, Price, Research, Trade } from "./types";

export const STALE_DAYS = 28;
export const researchId = (sym: string) => "research_" + sym;
export const SCORE_KEYS = [["quality", "Quality"], ["growth", "Growth"], ["valuation", "Valuation"], ["market", "Market view"]] as const;

export type Role = "Holding" | "Plan" | "Idea" | "Suggested" | "Following";
export interface StockCard {
  sym: string; roles: Role[]; row?: Research; evidence?: Evidence; asOf?: string; stale: boolean; asked: boolean;
  /** Claude's current call on the plan, review or idea, if there is one. */ call?: string;
  why?: string; item?: PlanItem; idea?: Idea; levels?: { low?: number; high?: number; target?: number | null; review?: number | null };
  ltp: number | null; dayPct: number | null; pos?: { qty: number; avg: number; pnlPct: number | null };
  results?: { date: string; confirmed: boolean; note?: string };
}

/** One card per stock on the desk: holdings, plan items, open ideas, suggestions and stocks being followed. */
export function stockCards(items: Items): StockCard[] {
  const roles = new Map<string, Set<Role>>();
  const add = (sym: string | undefined, r: Role) => { if (!sym) return; if (!roles.has(sym)) roles.set(sym, new Set()); roles.get(sym)!.add(r); };
  const lots = openLots(items), P = plan(items), adv = items.get("advice_latest") as Advice | undefined;
  const ideas = all<Idea>(items, "idea").filter((i) => i.status !== "Dropped");
  lots.forEach((l) => l.kind !== "Bond" && add(l.sym, "Holding"));
  P?.items?.forEach((i) => add(i.sym, "Plan"));
  ideas.forEach((i) => add(i.sym, "Idea"));
  adv?.ideas?.forEach((i) => add(i.sym, "Suggested"));
  all<Research>(items, "research").forEach((r) => { if (r.follow) add(r.sym, "Following"); });
  const coming = events(items);

  return [...roles].map(([sym, set]): StockCard => {
    const row = items.get(researchId(sym)) as Research | undefined;
    const item = P?.items?.find((i) => i.sym === sym), idea = ideas.find((i) => i.sym === sym);
    const action = adv?.actions?.find((a) => a.sym === sym), sug = adv?.ideas?.find((i) => i.sym === sym);
    // The same check can sit on several rows; show the newest one.
    const evidence = [row?.evidence, action?.evidence, item?.evidence, sug?.evidence, idea?.review?.evidence]
      .filter((e): e is Evidence => !!e).sort((a, b) => ((a.asOf || "") < (b.asOf || "") ? 1 : -1))[0];
    const asOf = evidence?.asOf || row?.date;
    const p = items.get("px_" + sym) as Price | undefined, ltp = px(items, sym);
    const mine = lots.filter((l) => l.sym === sym), qty = mine.reduce((a, l) => a + l.qty, 0);
    const avg = qty ? mine.reduce((a, l) => a + l.qty * l.price, 0) / qty : 0;
    const ev = coming.find((e) => e.sym === sym && e.kind === "Results");
    return {
      sym, roles: [...set], row, evidence, asOf, stale: !!asOf && diff(asOf, today()) > STALE_DAYS, asked: !!row?.ask,
      call: action?.call || (sug ? "Buy" : idea?.review?.verdict), why: action?.reason || sug?.why || item?.thesis || idea?.review?.notes || idea?.thesis,
      item, idea, levels: item ? { low: item.entryLow, high: item.entryHigh, target: item.target, review: item.review }
        : sug ? { low: sug.entryLow, high: sug.entryHigh, target: sug.target }
        : idea && (idea.entry || idea.target || idea.stop) ? { high: idea.entry ?? undefined, target: idea.target, review: idea.stop } : undefined,
      ltp, dayPct: ltp && p?.prev ? (ltp / p.prev - 1) * 100 : null,
      pos: qty ? { qty, avg, pnlPct: ltp ? (ltp / avg - 1) * 100 : null } : undefined,
      results: ev ? { date: ev.date, confirmed: !ev.expected, note: ev.note } : undefined,
    };
  }).sort((a, b) => Number(!!b.evidence) - Number(!!a.evidence) || (a.results?.date || "9").localeCompare(b.results?.date || "9") || a.sym.localeCompare(b.sym));
}

export type IpoStage = "Open now" | "Opening soon" | "Closed, not listed yet" | "Listed";
export const IPO_STAGES: IpoStage[] = ["Open now", "Opening soon", "Closed, not listed yet", "Listed"];

/** Worked out from the dates each time, so the page stays right between Claude's runs. Sources often leave a date out:
 * a listing or allotment date with no bidding dates means bidding is over, and bids so far mean it has opened. */
export function ipoStage(i: Ipo, on = today()): IpoStage {
  if (i.list && on >= i.list) return "Listed";
  if (i.close && on > i.close) return "Closed, not listed yet";
  if (i.open ? on >= i.open : !!i.close && !!i.subscribed) return "Open now";
  if (!i.open && !i.close && (i.list || i.allot)) return "Closed, not listed yet";
  return "Opening soon";
}

/** Smallest bid at the top of the price band. SME issues need at least two lots. */
export function ipoMin(i: Ipo) {
  const shares = i.lot ? i.lot * (i.minLots || (i.board === "SME" ? 2 : 1)) : 0;
  return { shares, amount: shares && i.priceHigh ? shares * i.priceHigh : null };
}
export const ipoSym = (i: Ipo) => i.sym || i.name.toUpperCase().replace(/\b(LTD|LIMITED|IPO)\b\.?/g, "").replace(/[^A-Z0-9]/g, "").slice(0, 20);
export const ipoKey = (i: Ipo) => ipoSym(i).toLowerCase();
export const ipoEventId = (i: Ipo) => "ipo_close_" + ipoKey(i);

export function ipoCalendar(items: Items) {
  const row = items.get("ipos_latest") as Ipos | undefined, t = today();
  // A listing drops off two weeks after its first trading day.
  const list = (row?.list || []).filter((i) => i.name && !(i.list && diff(i.list, t) > 14));
  const when = (i: Ipo) => (ipoStage(i) === "Open now" ? i.close : ipoStage(i) === "Opening soon" ? i.open : i.list) || "9";
  const sorted = [...list].sort((a, b) => when(a).localeCompare(when(b)));
  return { row, list: sorted, groups: IPO_STAGES.map((s) => ({ stage: s, list: sorted.filter((i) => ipoStage(i) === s) })).filter((g) => g.list.length) };
}

export const ipoTrade = (items: Items, i: Ipo) =>
  all<Trade>(items, "clr").find((t) => t.side === "Apply IPO" && t.sym === ipoSym(i) && t.status !== "Cancelled");

/** First day shares allotted in this IPO could be sold under the desk's holding rule. */
export const ipoFree = (items: Items, i: Ipo) => { const h = cfg(items).holdDays; return h > 0 && i.allot ? addD(i.allot, h) : null; };
