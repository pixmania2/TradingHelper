// Demo mode: a sample desk that lives only in this browser tab. Nothing here
// touches the database, so the real sign-in and data rules stay untouched.
import { addD, today } from "./format";
import { demoBriefDetail, demoCards, demoIpos } from "./demo-research";
import type { FactMap } from "./health";
import type { KiteSync } from "./kite/types";
import type { Item } from "./types";

export type Persona = "new" | "pro" | "csv";
export const PERSONA_ORDER: Persona[] = ["new", "pro", "csv"];
export const DEMO_COOKIE = "td-demo";
export const DEMO_CODE = "123456";
const STORE = "td-demo-items";

export function demoPersona(): Persona | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)td-demo=(new|pro|csv)/);
  return (m?.[1] as Persona) || null;
}
export function startDemo(p: Persona) {
  document.cookie = `${DEMO_COOKIE}=${p}; path=/; max-age=${60 * 60 * 6}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  sessionStorage.removeItem(STORE + "-" + p);
  sessionStorage.removeItem("td-tour");
}
export function endDemo() {
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0`;
  Object.keys(sessionStorage).filter((k) => k.startsWith("td-")).forEach((k) => sessionStorage.removeItem(k));
}
export const demoName = (p: Persona) => ({ new: "Asha", pro: "Ravi", csv: "Meera" })[p];

export function loadDemo(p: Persona): Item[] {
  try { const s = sessionStorage.getItem(STORE + "-" + p); if (s) return JSON.parse(s); } catch {}
  return p === "new" ? seedNew() : p === "pro" ? seedPro() : seedCsv();
}
export function saveDemo(p: Persona, items: Item[]) {
  try { sessionStorage.setItem(STORE + "-" + p, JSON.stringify(items)); } catch {}
}

const t = () => today();
const d = (n: number) => addD(t(), n);
const wiggle = (sym: string) => (([...sym].reduce((a, c) => a + c.charCodeAt(0), 0) % 31) - 15) / 1000;
// Index ETFs move with the sample brief's Nifty (-0.1%); other symbols get a small made-up move.
const move = (sym: string) => (/^(NIFTYBEES|ITBEES)$/.test(sym) ? -0.001 : wiggle(sym));
const px = (list: [string, number][]): Item[] => list.map(([sym, ltp]) => ({ id: "px_" + sym, type: "px", sym, ltp, at: t(), prev: +(ltp / (1 + move(sym))).toFixed(2) }) as Item);
/** Fill each sample sale's Nifty level on its buy and sell days from the same made-up price history the Returns page uses. */
function withNifty(items: Item[]): Item[] {
  const sells = items.filter((i) => i.type === "sell") as (Item & { buyDate: string; date: string; niftyBuy?: number; niftySell?: number })[];
  if (!sells.length) return items;
  const from = sells.reduce((a, s) => (s.buyDate < a ? s.buyDate : a), today());
  const n = demoHistory(items, from).NIFTY || [];
  const at = (day: string) => { let v: number | undefined; for (const [d, x] of n) { if (d > day) break; v = x; } return v ?? n[0]?.[1]; };
  for (const s of sells) { s.niftyBuy = at(s.buyDate); s.niftySell = at(s.date); }
  return items;
}
/** Past calls and answers for the scorecard: [source, symbol, call, days ago, reason, top of buy range, target]. */
const calls = (list: [string, string, string, number, string, number?, number?][]) => list.map(([from, sym, call, ago, reason, entryHigh, target]) =>
  ({ id: `call_${from}_${sym}_${call}_${d(ago)}`, type: "call", src: from, sym, call, since: d(ago), reason, entryHigh, entryLow: entryHigh && Math.round(entryHigh * 0.95), target }) as Item);
const answers = (list: [string, string, number, string, string?][]) => list.map(([sym, call, ago, status, reason]) =>
  ({ id: `dec_call_${sym}_${call}_${d(ago)}`, type: "decision", src: "call", sym, call, recDate: d(ago), status, reason, date: d(ago), seen: d(ago + 1) }) as Item);
/** An answer to a call that is still on the desk, with Claude's reply once a run has read it: [days ago the call was made, days ago it was answered]. */
const answered = (from: "call" | "newidea", sym: string, call: string, [made, on]: [number, number], status: string, rest: { reason?: string; detail?: string; reply?: string } = {}) =>
  ({ id: `dec_${from}_${sym}_${call}_${d(made)}`, type: "decision", src: from, sym, call, recDate: d(made), status, date: d(on), seen: d(on + 1), ...rest }) as Item;
const src = [{ title: "Sample source (demo)", url: "https://www.nseindia.com" }];

/** Asha: new investor whose employer needs pre-clearance and a 60-day hold. */
function seedNew(): Item[] {
  return withNifty([
    { id: "settings", type: "settings", holdDays: 60, validDays: 1, capital: 60000, maxPct: 25, tradeCap: 60, preclear: true, experience: "New", onboarded: true, comp: 1100000, salaried: true, regime: "new" },
    { id: "prefs", type: "prefs", risk: "Balanced", horizon: "1 to 3 years", goal: "Grow wealth", instruments: ["Index ETFs", "Large-cap stocks", "Gold ETFs"], sectors: ["Banks and finance", "Telecom", "Defence", "Power and renewables"], avoid: ["Tobacco"], monthly: 5000, emergency: "Yes, fully", notes: "Saving for a car in about two years.", updated: d(-20) },
    { id: "plan", type: "plan", budget: 50000, created: d(-80), horizon: "12 to 24 months", prefsSeen: d(-20),
      vision: "A ₹50,000 starter portfolio held for 12 to 24 months: about 40% in a Nifty 50 ETF as the core and the rest in quality large caps from sectors you like. Every buy is held at least 60 days, and holding past 12 months means gains are taxed as long-term.",
      items: [
        { sym: "NIFTYBEES", kind: "Stock", unit: "units", qty: 74, entryLow: 285, entryHigh: 298, target: 330, review: 265, hold: "3+ years (core)", status: "Buy now", thesis: "Core: the 50 largest companies for 0.04% a year. Six more units complete it." },
        { sym: "HDFCBANK", kind: "Stock", qty: 10, entryLow: 850, entryHigh: 890, target: 1000, review: 780, hold: "12 to 18 months", status: "Bought", thesis: "Largest private bank at a fair price; banks are a sector you like." },
        { sym: "BHARTIARTL", kind: "Stock", qty: 3, entryLow: 1950, entryHigh: 2020, target: 2300, review: 1800, hold: "12 to 18 months", status: "Bought", thesis: "Telecom leader; profits rising with tariffs and data use." },
        { sym: "BEL", kind: "Stock", qty: 12, entryLow: 410, entryHigh: 435, target: 500, review: 380, hold: "12 to 18 months", status: "Buy now", thesis: "Defence electronics leader with a large order book." },
        { sym: "NTPC", kind: "Stock", qty: 12, entryLow: 305, entryHigh: 322, target: 370, review: 290, hold: "12 to 18 months", status: "Buy now", thesis: "India's largest power producer, adding renewables." },
      ],
      changes: [
        { date: d(-80), added: 50000, text: "Plan created with ₹50,000: Nifty ETF core plus three large caps." },
        { date: d(-20), added: 0, text: "Re-tuned to your profile: swapped a pharma pick for BEL (defence) and NTPC (power), sectors you chose." },
        { date: d(-2), added: 0, text: "Raised the Nifty ETF from 68 to 74 units to use the money left over in the budget." },
      ] },
    { id: "cap_base", type: "capital", date: d(-80), amount: 50000, note: "Starting capital" },
    { id: "cap_add1", type: "capital", date: d(-1), amount: 10000, note: "Bonus" },
    { id: "cap_out1", type: "capital", kind: "withdraw", date: d(-3), amount: 8000, by: d(75), note: "Car down payment" },
    { id: "l1", type: "lot", sym: "NIFTYBEES", kind: "Stock", qty: 68, orig: 68, price: 289.4, date: d(-78) },
    // Two buys of one stock: the second restarted the hold for all ten shares.
    { id: "l2", type: "lot", sym: "HDFCBANK", kind: "Stock", qty: 6, orig: 6, price: 852, date: d(-75) },
    { id: "l2b", type: "lot", sym: "HDFCBANK", kind: "Stock", qty: 4, orig: 4, price: 874.5, date: d(-41) },
    { id: "l3", type: "lot", sym: "BHARTIARTL", kind: "Stock", qty: 3, orig: 3, price: 1968, date: d(-12) },
    { id: "l4", type: "lot", sym: "ITBEES", kind: "Stock", qty: 0, orig: 20, price: 38.2, date: d(-140) },
    { id: "s1", type: "sell", sym: "ITBEES", qty: 20, price: 42.6, date: d(-62), buyPrice: 38.2, buyDate: d(-140) },
    { id: "c1", type: "clr", sym: "BEL", side: "Buy", kind: "Stock", status: "Planned", qty: 12, price: 430, reqDate: t(), note: "From plan: entry ₹410–435" },
    { id: "c2", type: "clr", sym: "NTPC", side: "Buy", kind: "Stock", status: "Pre-cleared", qty: 12, price: 320, reqDate: t(), apprDate: t(), note: "Approved on the office laptop this morning" },
    { id: "c3", type: "clr", sym: "NIFTYBEES", side: "Buy", kind: "Stock", status: "Executed", qty: 68, price: 289.4, reqDate: d(-78), apprDate: d(-78), orderDate: d(-78), execDate: d(-78) },
    // Calls from earlier reviews, for the scorecard.
    ...calls([
      ["plan", "NIFTYBEES", "Buy", -78, "Core: the 50 largest companies for 0.04% a year."],
      ["call", "TCS", "Buy", -72, "Large IT at a fair price; steady dividends.", 3050, 3500],
      ["call", "ITC", "Trim", -66, "Tobacco is on your avoid list."],
      ["call", "ICICIBANK", "Buy", -58, "Best-run large private bank; a sector you like.", 1700, 1900],
      ["call", "SUNPHARMA", "Buy", -49, "Pharma leader with a growing US business.", 1900, 2050],
      ["call", "HDFCBANK", "Buy", -75, "Largest private bank at a fair price; banks are a sector you like.", 890, 1000],
      ["call", "BHARTIARTL", "Buy", -12, "Telecom leader; profits rising with tariffs and data use.", 2080, 2300],
      ["call", "LT", "Wait", -9, "Good order book, but only worth buying on a dip.", 3300, 4300],
    ]),
    ...answers([["TCS", "Buy", -72, "rejected", "I prefer a different stock"], ["ICICIBANK", "Buy", -58, "accepted"], ["SUNPHARMA", "Buy", -49, "rejected", "I don't agree with the thesis"]]),
    answered("call", "NTPC", "Buy", [-2, -1], "accepted"),
    { id: "i1", type: "idea", sym: "HAL", theme: "Defence", status: "Watching", thesis: "Aircraft and helicopters; complements BEL. My cousin's supplier note says engine deliveries pick up next year.", entry: 5200, target: 6300, stop: 4800, created: d(-9), trigger: "Buy if it dips near ₹5,200", c1: true,
      review: { date: d(-2), verdict: "Watch", notes: "The supplier note's delivery timeline matches HAL's own guidance, so the thesis holds. At ₹5,510 it is above your ₹5,200 entry and one share is about 9% of your capital; wait for a dip or fund it from the next top-up.", docs: ["HAL supplier note.pdf"], sources: src } },
    { id: "doc1", type: "doc", ideaId: "i1", name: "HAL supplier note.pdf", size: 184000, pages: 3, added: d(-3), text: "--- Page 1 ---\nSample document (demo). Engine deliveries to the airframe line are planned to rise from 12 to 20 a year from next April...\n\n--- Page 2 ---\nOrder book visibility: about four years of revenue..." },
    { id: "i2", type: "idea", sym: "GOLDBEES", theme: "Hedge", status: "Ready", thesis: "Small gold ETF hedge, 5% of the portfolio.", entry: 103, target: 115, created: d(-5), c1: true, c2: true, c3: true,
      review: { date: d(-2), verdict: "Buy", notes: "A 5% gold sleeve suits a balanced profile and lowers swings. Inside your entry; pre-clear and buy 30 units.", sources: src } },
    { id: "i3", type: "idea", sym: "TATAPOWER", theme: "Power and renewables", status: "Watching", thesis: "Rooftop solar demand in my housing society is booming; 40 of 60 flats signed up this year.", created: d(-1), ask: true },
    { id: "e1", type: "event", date: d(9), sym: "HDFCBANK", kind: "Results", note: "Quarterly results" },
    { id: "e2", type: "event", date: d(22), sym: "BHARTIARTL", kind: "Ex-dividend" },
    { id: "n1", type: "note", date: d(-2), text: "Bank stocks fell on inflation news. Plan says hold; nothing to do." },
    ...px([["NIFTYBEES", 295.8], ["HDFCBANK", 874.2], ["BHARTIARTL", 2021.2], ["BEL", 426.9], ["NTPC", 319], ["HAL", 5509.5], ["GOLDBEES", 103.4], ["ITBEES", 41.9], ["TCS", 3120], ["ITC", 402], ["ICICIBANK", 1644.7], ["SUNPHARMA", 1795], ["LT", 3890]]),
    { id: "advice_latest", type: "advice", date: d(-2), onTrack: true, stance: "On track",
      outlook: "Three of five positions are in place; the core needs six more units. BEL and NTPC are inside their entry ranges, so this week is a good time to finish the plan. A ₹10,000 bonus arrived yesterday. After setting aside ₹8,000 for the car, ₹2,000 is new money that the next morning run adds to the plan.",
      actions: [
        { sym: "BEL", call: "Buy", reason: "Buy 12 at ₹410–435. Pre-clear on the office laptop first." },
        { sym: "NTPC", call: "Buy", reason: "Pre-cleared today: place the limit order (12 at up to ₹322) before the close." },
        { sym: "NIFTYBEES", call: "Hold", reason: "Core holding, now past the 60-day lock. The last 6 units restart the lock on all of them, so buy them in one go." },
        { sym: "HDFCBANK", call: "Hold", reason: "All 10 shares are locked for 19 more days, because the second buy restarted the clock. Thesis intact." },
        { sym: "BHARTIARTL", call: "Hold", reason: "Bought 12 days ago; in the lock." },
      ],
      reminders: ["NTPC approval lapses tonight: place the order today.", "HDFC Bank results in 9 days."], sources: src } as Item,
    ...demoCards(["HDFCBANK", "BHARTIARTL", "BEL", "NTPC"]), demoIpos(), { id: "research_TITAN", type: "research", sym: "TITAN", follow: true, ask: true } as Item,
    { id: "brief_latest", type: "brief", date: t(), detail: demoBriefDetail(), headline: "Sample brief: Nifty 25,901 (-0.1%), Sensex 84,460 (-0.2%) as early gains faded.",
      points: ["Pharma led and banks lagged (sample text).", "Inflation above 6% keeps rate hikes in play, the plan's main risk.", "FIIs were small buyers; DIIs took profits.", "Support near 25,550; resistance near 26,300."],
      watch: [{ sym: "BEL", note: "Inside your ₹410–435 entry range." }, { sym: "HDFCBANK", note: "Results in 9 days; no action needed." }], sources: src } as Item,
  ] as Item[]);
}

/** Ravi: seasoned investor with no firm rules; gets a portfolio review instead of a starter plan. */
function seedPro(): Item[] {
  const lots: [string, number, number][] = [["HDFCBANK", 400, 781], ["ICICIBANK", 60, 1210], ["POLYCAB", 20, 5100], ["TITAN", 25, 3130], ["BEL", 300, 324], ["DIVISLAB", 8, 4800], ["INFY", 40, 1450], ["NTPC", 150, 330], ["ASIANPAINT", 30, 3200], ["ZEEL", 300, 143], ["GOLDBEES", 300, 78], ["NIFTYBEES", 200, 245]];
  return [
    { id: "settings", type: "settings", holdDays: 0, validDays: 1, capital: 1150000, maxPct: 15, preclear: false, experience: "Experienced", onboarded: true, comp: 2800000, salaried: false, regime: "new" },
    { id: "prefs", type: "prefs", risk: "Growth", horizon: "3 to 5 years", goal: "Grow wealth", instruments: ["Large-cap stocks", "Mid and small caps", "Gold ETFs", "IPOs"], sectors: ["Banks and finance", "IT", "Defence", "Chemicals"], avoid: ["Real estate"], monthly: 20000, emergency: "Yes, fully", notes: "Prefer fewer, bigger positions.", updated: d(-6) },
    { id: "cap_base", type: "capital", date: d(-400), amount: 1150000, note: "Portfolio at start" },
    ...lots.map(([sym, qty, price], i) => ({ id: "pl" + i, type: "lot", sym, kind: "Stock", qty, orig: qty, price, date: d(-400), dateApprox: true, ref: "kite-holdings" })),
    // Calls from earlier reviews, for the scorecard.
    ...calls([
      ["call", "WIPRO", "Exit", -118, "Growth has stalled and better IT names are available."],
      ["call", "POLYCAB", "Add", -110, "Market leader in cables with steady margins.", 7600, 8400],
      ["newidea", "CDSL", "Buy", -96, "Earns from every new demat account.", 1500, 1700],
      ["call", "TATASTEEL", "Trim", -88, "Steel prices are rolling over."],
      ["newidea", "COFORGE", "Buy", -75, "Mid-size IT with strong deal wins.", 1950, 2200],
      ["review", "PAYTM", "Avoid", -61, "Still losing money, and the rules keep changing."],
      ["call", "DIVISLAB", "Add", -47, "Custom manufacturing orders are building.", 13400, 14500],
      ["call", "ASIANPAINT", "Exit", -40, "New competitors are cutting into margins."],
      ["call", "ZEEL", "Exit", -33, "No clear recovery in ad revenue."],
      ["call", "HDFCBANK", "Trim", -16, "Over your 15% limit."],
    ]),
    ...answers([["WIPRO", "Exit", -118, "accepted"], ["POLYCAB", "Add", -110, "rejected", "Already own enough of it"], ["TATASTEEL", "Trim", -88, "accepted"], ["DIVISLAB", "Add", -47, "accepted"], ["ASIANPAINT", "Exit", -40, "rejected", "Not now: timing"]]),
    answered("call", "INFY", "Add", [-2, -1], "rejected", { reason: "Not enough cash", detail: "I'd rather not add new money this month.", reply: "Understood. Trimming HDFC Bank would free the cash, so I'll raise this again only after that sale." }),
    answered("newidea", "SRF", "Buy", [-2, -1], "accepted"),
    { id: "ri1", type: "idea", sym: "PERSISTENT", theme: "IT", status: "Watching", thesis: "Mid-size IT with the best deal wins; a client contact says two large renewals are signed.", entry: 5600, target: 6800, stop: 5000, created: d(-4), ask: true },
    { id: "rdoc1", type: "doc", ideaId: "ri1", name: "Channel check notes.txt", size: 6200, added: d(-4), text: "Sample notes (demo). Two renewals signed in November, both multi-year..." },
    { id: "c1", type: "clr", sym: "SRF", side: "Buy", kind: "Stock", status: "Planned", qty: 20, price: 2650, reqDate: t(), note: "From review idea" },
    ...px([["HDFCBANK", 871.8], ["ICICIBANK", 1644.7], ["POLYCAB", 7474], ["TITAN", 4778], ["BEL", 426.9], ["DIVISLAB", 12929], ["INFY", 1126.9], ["NTPC", 317.5], ["ASIANPAINT", 2618], ["ZEEL", 67.3], ["GOLDBEES", 103.4], ["NIFTYBEES", 293.9], ["SRF", 2647], ["WIPRO", 241], ["CDSL", 1406.9], ["TATASTEEL", 168], ["COFORGE", 1840], ["PAYTM", 1240], ["HAL", 5509.5], ["PERSISTENT", 6180]]),
    { id: "re1", type: "event", date: d(9), sym: "HDFCBANK", kind: "Results", note: "Quarterly results" },
    { id: "advice_latest", type: "advice", date: d(-2), onTrack: false, stance: "Needs attention",
      summary: { topRisk: "HDFC Bank is about 28% of the portfolio; one weak bank quarter hits everything." },
      outlook: "A strong portfolio, up about 20% on cost. HDFC Bank is above your 15% limit and two holdings (Zee, Asian Paints) are well below cost. Trimming the bank and booking those losses can be done at almost no tax, and the money fits the chemicals and IT ideas under Worth a look.",
      actions: [
        { sym: "HDFCBANK", call: "Trim", since: d(-16), reason: "About 28% of the portfolio. Sell about 180 shares to bring it near 15%." },
        { sym: "ZEEL", call: "Exit", since: d(-33), reason: "Down 53% with no clear recovery; books about ₹23,000 of loss to offset the bank gain." },
        { sym: "ASIANPAINT", call: "Exit", reason: "Down 18%, new competitors; not one of your sectors. You said the timing was wrong when I first raised it; the reasons still stand." },
        { sym: "INFY", call: "Add", reason: "IT is one of your sectors; add 30 near ₹1,100 to ₹1,140." },
      ],
      rest: "The other 8 holdings need nothing now. Let the big winners (Polycab, Divi's, Titan) run; Gold BeES stays as the hedge.",
      ideas: [
        { sym: "SRF", why: "Chemicals is one of your sectors and you own none.", entryLow: 2550, entryHigh: 2700, target: 3100, horizon: "2 to 3 years", size: "About 3% (₹60,000)" },
        { sym: "HAL", why: "Adds aircraft to your BEL defence holding.", entryLow: 5300, entryHigh: 5600, target: 6500, horizon: "2 to 3 years", size: "About 2% (₹40,000)" },
        { sym: "PERSISTENT", why: "Quality IT mid cap to build your IT weight.", entryLow: 6000, entryHigh: 6300, target: 7400, horizon: "2 to 3 years", size: "About 2% (₹40,000)" },
      ],
      themes: [{ name: "Tax-neutral rebalancing", why: "Losses on Zee and Asian Paints roughly cancel the gain from trimming HDFC Bank." }, { name: "Fewer, bigger positions", why: "Matches your note; fold small laggards into best ideas." }],
      reminders: ["Check long-term vs short-term in Console before selling: buy dates from Kite are approximate."], sources: src } as Item,
    ...demoCards(["HDFCBANK", "BEL", "NTPC", "POLYCAB", "SRF"]), demoIpos(),
    { id: "brief_latest", type: "brief", date: t(), detail: demoBriefDetail(), headline: "Sample brief: Nifty 25,901 (-0.1%), Sensex 84,460 (-0.2%).",
      points: ["Banks lagged on inflation worries (sample text).", "IT steady ahead of US data.", "Gold near record highs."],
      watch: [{ sym: "HDFCBANK", note: "Your largest holding; results in 9 days." }], sources: src } as Item,
  ] as Item[];
}

/** Meera: careful investor whose broker has no sync, so she uploads a holdings statement. */
function seedCsv(): Item[] {
  const held: [string, number, number, number][] = [["HDFCBANK", 120, 742, 868], ["ITC", 250, 388, 402], ["NIFTYBEES", 300, 228, 293.5], ["COALINDIA", 150, 362, 392], ["HINDUNILVR", 25, 2480, 2390], ["SBIN", 60, 690, 905], ["NESTLEIND", 40, 1190, 1265], ["GOLDBEES", 400, 71, 102.6]];
  // A statement only brings a last price, so there is no previous close here, just like on a real desk.
  const last = (sym: string, ltp: number, at = d(-9)) => ({ id: "px_" + sym, type: "px", sym, ltp, at }) as Item;
  return [
    { id: "settings", type: "settings", holdDays: 0, validDays: 1, capital: 510000, maxPct: 20, preclear: false, experience: "Experienced", onboarded: true, broker: "statement", comp: 900000, salaried: true, regime: "new" },
    { id: "prefs", type: "prefs", risk: "Conservative", horizon: "5+ years", goal: "Steady income (dividends)", instruments: ["Index ETFs", "Large-cap stocks", "Gold ETFs"], sectors: ["FMCG and consumer", "Banks and finance", "Power and renewables"], avoid: ["Metals", "Real estate"], monthly: 10000, emergency: "Yes, fully", notes: "Prefer companies that pay regular dividends.", updated: d(-30) },
    { id: "cap_base", type: "capital", date: d(-400), amount: 510000, note: "Portfolio at start" },
    ...held.map(([sym, qty, price], i) => ({ id: "ml" + i, type: "lot", sym, kind: "Stock", qty, orig: qty, price, date: d(-400), dateApprox: true, ref: "statement" })),
    ...held.map(([sym, , , ltp]) => last(sym, ltp)), last("NTPC", 319), last("TCS", 3120), last("KOTAKBANK", 2150), last("POWERGRID", 268),
    { id: "statement_sync", type: "statement", at: d(-9) + "T10:30:00.000Z", file: "holdings-earlier.csv", count: held.length },
    ...calls([
      ["call", "SBIN", "Add", -82, "Cheapest of the large banks with a good dividend.", 960, 1050],
      ["newidea", "TCS", "Buy", -68, "Steady dividends and no debt.", 3300, 3600],
      ["newidea", "POWERGRID", "Buy", -68, "Regulated returns and a dividend above 3%.", 290, 320],
      ["call", "ITC", "Trim", -54, "Household goods are a large part of the portfolio."],
      ["newidea", "KOTAKBANK", "Buy", -41, "Careful lender at a fair price.", 2250, 2500],
    ]),
    ...answers([["SBIN", "Add", -82, "accepted"]]),
    answered("newidea", "TCS", "Buy", [-68, -67], "rejected", { reason: "Too risky for me" }),
    answered("call", "HINDUNILVR", "Exit", [-9, -8], "accepted"),
    answered("newidea", "NTPC", "Buy", [-9, -8], "accepted"),
    { id: "me1", type: "event", date: d(16), sym: "COALINDIA", kind: "Ex-dividend", note: "Interim dividend (sample)" },
    { id: "advice_latest", type: "advice", date: d(-2), onTrack: true, stance: "Healthy, a little lopsided",
      summary: { topRisk: "Everyday-goods companies are over a third of the portfolio; the Nifty 50 has far less there." },
      outlook: "A calm portfolio, up about 14% on cost, with dividends coming in. The one thing to fix is how much sits in household goods. You accepted both calls from the last review, so upload a fresh statement once the trades settle and the next review starts from what you really hold.",
      actions: [
        { sym: "HINDUNILVR", call: "Exit", since: d(-9), reason: "Slow growth, and ITC and Nestle already cover the sector. Sell all 25." },
        { sym: "ITC", call: "Trim", reason: "About 18% of the portfolio. Sell about 40 shares to bring it near 15%." },
      ],
      rest: "The other 6 holdings need nothing now. Coal India and ITC pay the most income; Gold BeES steadies the rest.",
      ideas: [{ sym: "NTPC", since: d(-9), why: "Regular dividends from a sector you like, and you own no power company.", entryLow: 305, entryHigh: 322, target: 370, horizon: "3+ years", size: "About 3% (₹19,000)" }],
      reminders: ["Your last statement is 9 days old. Upload a new one after your trades settle."], sources: src } as Item,
    ...demoCards(["HDFCBANK", "NTPC"]), demoIpos(),
    { id: "brief_latest", type: "brief", date: t(), detail: demoBriefDetail(), headline: "Sample brief: Nifty 25,901 (-0.1%), Sensex 84,460 (-0.2%).",
      points: ["Banks lagged on inflation worries (sample text).", "Consumer goods were steady.", "Gold near record highs."],
      watch: [{ sym: "COALINDIA", note: "Goes ex-dividend in 16 days (sample)." }], sources: src } as Item,
  ] as Item[];
}

/** The statement a visitor can try on Meera's desk: names and ISINs only, one new stock, one sold, one mutual fund. */
export const DEMO_STATEMENT = { name: "sample-holdings.csv", text: `Holdings statement (sample),,,,
Stock Name,ISIN,Quantity,Average buy price,Closing price
HDFC BANK LTD,INE040A01034,120,742.00,874.20
ITC LTD,INE154A01025,250,388.00,404.10
NIPPON INDIA ETF NIFTY BEES,INF204KB14I2,300,228.00,295.80
COAL INDIA LTD,INE522F01014,150,362.00,396.50
STATE BANK OF INDIA,INE062A01020,60,690.00,911.00
NESTLE INDIA LTD,INE239A01024,40,1190.00,1271.00
NIPPON INDIA ETF GOLD BEES,INF204KB17I5,400,71.00,103.40
NTPC LTD,INE733E01010,60,317.20,319.00
SAMPLE FLEXI CAP FUND DIRECT,INF000X01AB1,812.44,41.20,55.10
` };
/** Stands in for the symbol lookup, which the demo can't call. */
const DEMO_ISIN: Record<string, string> = { INE040A01034: "HDFCBANK", INE154A01025: "ITC", INF204KB14I2: "NIFTYBEES", INE522F01014: "COALINDIA", INE062A01020: "SBIN", INE239A01024: "NESTLEIND", INF204KB17I5: "GOLDBEES", INE733E01010: "NTPC" };
export const demoSymbol = (isin: string) => DEMO_ISIN[isin] || "";

/** What a Kite sync returns in the demo: holdings, today's fills and idle cash. */
export function demoKite(p: Persona): KiteSync {
  const at = new Date().toISOString();
  if (p === "new") return {
    at, user: "Asha (demo)", cash: 14650,
    holdings: [
      { sym: "NIFTYBEES", exchange: "NSE", qty: 68, avg: 289.4, ltp: 295.8, close: 296.6, dayPct: -0.3 },
      { sym: "HDFCBANK", exchange: "NSE", qty: 10, avg: 861, ltp: 874.2, close: 875, dayPct: -0.1 },
      { sym: "BHARTIARTL", exchange: "NSE", qty: 3, avg: 1968, ltp: 2021.2, close: 2003, dayPct: 0.9 },
      { sym: "NTPC", exchange: "NSE", qty: 12, avg: 318.6, ltp: 319, close: 320.1, dayPct: -0.3 },
    ],
    trades: [{ id: "DEMO-T1", order: "DEMO-O1", sym: "NTPC", exchange: "NSE", side: "BUY", qty: 12, price: 318.6, at: `${t()} 10:02:11` }],
  };
  return {
    at, user: "Ravi (demo)", cash: 182400,
    holdings: [
      ...(() => {
        const seed = seedPro(), ltp = (s: string) => (seed.find((x) => x.id === "px_" + s) as unknown as { ltp?: number })?.ltp ?? 0;
        return seed.filter((x) => x.type === "lot").map((x) => { const l = x as unknown as { sym: string; qty: number; price: number }; return { sym: l.sym, exchange: "NSE", qty: l.qty, avg: l.price, ltp: ltp(l.sym), close: null, dayPct: null }; });
      })(),
      { sym: "CDSL", exchange: "NSE", qty: 50, avg: 720, ltp: 1406.9, close: 1418, dayPct: -0.8 },
    ],
    trades: [],
  };
}

/** Made-up daily closes for the demo's Returns page: a seeded random walk that ends at each sample price. */
export function demoHistory(items: Item[], from: string): Record<string, [string, number][]> {
  const days: string[] = [];
  for (let s = from; s <= today(); s = addD(s, 1)) { const w = new Date(s + "T12:00:00").getDay(); if (w !== 0 && w !== 6) days.push(s); }
  const last = new Map<string, number>([["NIFTY", 25901]]);
  for (const i of items) if (i.type === "px") last.set(i.sym, i.ltp);
  const out: Record<string, [string, number][]> = {};
  for (const [sym, end] of last) {
    let seed = [...sym].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };
    const vol = sym === "NIFTY" ? 0.008 : 0.014, drift = sym === "NIFTY" ? 0.0003 : 0.0006;
    const vals: number[] = []; let v = end;
    for (let k = days.length - 1; k >= 0; k--) { vals[k] = +v.toFixed(2); v = v / (1 + drift + rnd() * vol * 2); }
    out[sym] = days.map((d, k) => [d, vals[k]]);
  }
  return out;
}

/** Made-up market sensitivity for the demo's health check. Sectors come from the built-in list. */
export function demoFacts(syms: string[]): FactMap {
  const beta: Record<string, number> = { HDFCBANK: 1.05, ICICIBANK: 1.1, POLYCAB: 1.3, TITAN: 0.95, BEL: 1.35, DIVISLAB: 0.8, INFY: 0.9, NTPC: 0.95, ASIANPAINT: 0.75, ZEEL: 1.4, GOLDBEES: 0, BHARTIARTL: 0.8, CDSL: 1.5, ITC: 0.6, COALINDIA: 0.9, HINDUNILVR: 0.5, SBIN: 1.2, NESTLEIND: 0.55 };
  return Object.fromEntries(syms.map((s) => [s, { sector: null, beta: beta[s] ?? 1 }]));
}
