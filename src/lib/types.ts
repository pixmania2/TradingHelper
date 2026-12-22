export type Kind = "Stock" | "Bond" | "IPO";
export type Stage = "Planned" | "Pre-cleared" | "Order entered" | "Executed" | "Cancelled";
export type Side = "Buy" | "Sell" | "Apply IPO";

export interface Base { id: string; type: string; upd?: number }
export interface Settings extends Base { type: "settings"; holdDays: number; validDays: number; capital: number; maxPct: number; preclear?: boolean; experience?: string; onboarded?: boolean;
  /** Firm limit on trades per calendar quarter (0 or missing = no limit). One trade = same stock, same direction, same day. Mutual funds don't count. */ tradeCap?: number;
  /** Where holdings come from: Zerodha Kite sync (default) or an uploaded holdings statement (any other broker). */ broker?: "kite" | "statement";
  /** Fallback when no compensation is given. */ taxSlab?: number;
  /** Total yearly compensation and other income, before tax (₹). */ comp?: number; salaried?: boolean; regime?: "new" | "old"; /** Old regime only: 80C, HRA and so on. */ deductions?: number }
export interface Lot extends Base { type: "lot"; sym: string; kind?: Kind; qty: number; orig?: number; price: number; date: string; dateApprox?: boolean; nifty?: number | null; tids?: string[]; ref?: string }
export interface Sell extends Base { type: "sell"; sym: string; qty: number; price: number; date: string; buyPrice: number; buyDate: string; niftyBuy?: number | null; niftySell?: number | null; ref?: string; tids?: string[] }
export interface Trade extends Base {
  type: "clr"; sym: string; side: Side; kind?: Kind; status: Stage | string; qty?: number | null; price?: number | null;
  preDate?: string; apprDate?: string; reqDate?: string; orderDate?: string; execDate?: string; note?: string;
}
export interface Idea extends Base {
  type: "idea"; sym: string; theme?: string; thesis?: string; entry?: number | null; target?: number | null; stop?: number | null;
  status: "Watching" | "Ready" | "Bought" | "Dropped"; trigger?: string; c1?: boolean; c2?: boolean; c3?: boolean; created?: string;
  /** Ask the next morning run to check this idea (and its documents). */ ask?: boolean;
  /** Written by the morning run: its view of the idea. */ review?: { date: string; verdict: string; notes: string; docs?: string[]; sources?: Source[]; evidence?: Evidence };
}
/** Text read from a document the user attached to an idea. The file itself is not stored. */
export interface Doc extends Base { type: "doc"; ideaId: string; name: string; size: number; pages?: number; added: string; text: string; truncated?: boolean; note?: string }
export interface DeskEvent extends Base { type: "event"; date: string; sym?: string; kind: string; note?: string; auto?: boolean }
export interface Note extends Base { type: "note"; date: string; text: string }
export interface Price extends Base { type: "px"; sym: string; ltp: number; at: string; /** Previous close, from the last Kite sync. */ prev?: number }
export interface PlanItem {
  sym: string; kind?: Kind; qty: number; unit?: string; entryLow?: number; entryHigh?: number; target?: number | null;
  review?: number | null; hold?: string; thesis?: string; status?: string; evidence?: Evidence;
}
export interface PlanChange { date: string; text: string; added?: number }
export interface Plan extends Base { type: "plan"; vision?: string; horizon?: string; budget?: number; items?: PlanItem[]; created?: string; changes?: PlanChange[]; prefsSeen?: string }
/** Money in (kind "add", the default) or a planned withdrawal (kind "withdraw", needed by `by`). */
export interface Capital extends Base { type: "capital"; date: string; amount: number; note?: string; kind?: "add" | "withdraw"; by?: string; done?: boolean; doneDate?: string }
export interface Prefs extends Base {
  type: "prefs"; risk?: string; horizon?: string; goal?: string; instruments?: string[]; sectors?: string[]; avoid?: string[];
  monthly?: number | null; emergency?: string; notes?: string; updated?: string;
}
/** `since`: the date Claude first made this call. Runs keep it while the same call stands, so an Accept/Reject answer stays attached. */
export interface Call { sym: string; call: string; reason: string; locked?: boolean; since?: string; price?: string; entryLow?: number; entryHigh?: number; target?: number; evidence?: Evidence }
export interface Source { title?: string; url?: string }
export interface NewIdea { sym: string; why: string; since?: string; entryLow?: number; entryHigh?: number; target?: number; horizon?: string; size?: string; evidence?: Evidence }
export interface Advice extends Base {
  type: "advice"; date: string; ideas?: NewIdea[]; summary?: { value?: number; invested?: number; pnlPct?: number; topRisk?: string }; onTrack?: boolean | null; stance?: string; outlook?: string; actions?: Call[];
  reminders?: string[]; rest?: string; themes?: { name: string; why: string }[]; sources?: Source[];
}
export interface Brief extends Base {
  type: "brief"; date: string; headline?: string; points?: string[]; watch?: { sym?: string; note?: string }[]; sources?: Source[];
  /** The longer version for the Market page. */ detail?: BriefDetail;
}
export interface BriefDetail {
  indices?: { name: string; close?: number; pct?: number }[]; sectors?: { name: string; pct?: number; why?: string }[];
  /** Net buying in ₹ crore; negative means net selling. */ flows?: { fii?: number; dii?: number; period?: string };
  agenda?: { date: string; what: string; why?: string }[];
}
/** The check behind a call, written by the runs: scores, numbers, analyst view, risks and how the levels were set. */
export interface Evidence {
  asOf?: string; scores?: Partial<Record<"quality" | "growth" | "valuation" | "market", { score?: string; note?: string }>>;
  fundamentals?: { label: string; value: string; period?: string; source?: string }[];
  market?: { consensus?: string; avgTarget?: string; upside?: string; recent?: string[] };
  risks?: string[]; breaks?: string; method?: { target?: string; review?: string; size?: string }; sources?: Source[];
}
/** Research card for one stock (id "research_SYM"). The runs fill it in; `ask` requests a card or a fresh check. */
export interface Research extends Base {
  type: "research"; sym: string; name?: string; sector?: string; about?: string; date?: string; ask?: boolean;
  /** Added by the user, so it stays even if the stock isn't held or planned. */ follow?: boolean;
  results?: { date: string; confirmed?: boolean; note?: string }; exDiv?: { date: string; note?: string };
  /** What the last results said. */ last?: { period?: string; text?: string }; watchFor?: string[]; evidence?: Evidence;
}
export interface Ipo {
  name: string; sym?: string; board?: "Mainboard" | "SME"; about?: string; /** Rough timing when dates aren't announced. */ when?: string;
  open?: string; close?: string; allot?: string; list?: string; priceLow?: number; priceHigh?: number; lot?: number; /** SME issues need more than one lot. */ minLots?: number;
  sizeCr?: number; /** Share of the issue that is existing owners selling. */ ofsPct?: number;
  verdict?: "Apply" | "Avoid" | "Watch" | string; why?: string; subscribed?: string; result?: { price?: number; pct?: number }; evidence?: Evidence; sources?: Source[];
}
/** The IPO calendar, one row per user (id "ipos_latest"). */
export interface Ipos extends Base { type: "ipos"; date: string; note?: string; list: Ipo[] }
/** The user's answer to one of Claude's recommendations. The id is fixed per recommendation (see decisionId). */
export interface Decision extends Base {
  type: "decision"; src: "call" | "newidea" | "review"; sym: string; call: string; recDate: string;
  status: "accepted" | "rejected"; reason?: string; detail?: string; date: string;
  /** Written by Claude's run once it has taken the answer into account. */ seen?: string; reply?: string;
}
/** A call as it was first made. Kept because each run overwrites the latest review; the scorecard is worked out from these. */
export interface CallRec extends Base {
  type: "call"; src: "call" | "newidea" | "review" | "plan"; sym: string; call: string; since: string;
  reason?: string; entryLow?: number; entryHigh?: number; target?: number;
}
export type Item = CallRec | Decision | Prefs | Capital | Settings | Lot | Sell | Trade | Idea | Doc | DeskEvent | Note | Price | Plan | Advice | Brief | Research | Ipos;
