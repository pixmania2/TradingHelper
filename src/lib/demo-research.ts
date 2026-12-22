// Sample research cards, IPOs and market detail for the demo. Every number and every IPO company here is made up.
import { addD, pd, today } from "./format";
import type { BriefDetail, Evidence, Ipo, Item, Research } from "./types";

const d = (n: number) => addD(today(), n);
/** The nth weekday from today, so sample dates never land on a weekend. */
const wd = (n: number) => { let s = today(), left = Math.abs(n); const step = n < 0 ? -1 : 1; while (left > 0 || [0, 6].includes(pd(s).getDay())) { s = addD(s, step); if (![0, 6].includes(pd(s).getDay())) left--; } return s; };
const src = [{ title: "Sample source (demo)", url: "https://www.nseindia.com" }];
type S = "Strong" | "OK" | "Weak";
const ev = (days: number, q: [S, string], g: [S, string], v: [S, string], m: [S, string], rest: Omit<Evidence, "asOf" | "scores" | "sources">): Evidence => ({
  asOf: d(days), scores: { quality: { score: q[0], note: q[1] }, growth: { score: g[0], note: g[1] }, valuation: { score: v[0], note: v[1] }, market: { score: m[0], note: m[1] } }, ...rest, sources: src });
const f = (label: string, value: string, period = "Last quarter") => ({ label, value, period, source: "Sample" });

const CARDS: Record<string, Omit<Research, "id" | "type" | "sym">> = {
  HDFCBANK: { name: "HDFC Bank", sector: "Banks", about: "India's largest private bank, lending to homes, businesses and consumers. Sample figures for the demo.", results: { date: wd(7), confirmed: true, note: "Quarterly results" },
    last: { period: "last quarter", text: "Profit grew 9% and bad loans stayed low, but margins slipped a little." }, watchFor: ["Net interest margin", "Deposit growth"],
    evidence: ev(-2, ["Strong", "Low bad loans and plenty of capital."], ["OK", "Profit up 9%, slower than its history."], ["Strong", "2.2 times book against a five-year median of 2.8."], ["Strong", "Most analysts rate it Buy."], {
      fundamentals: [f("Net profit", "+9% on a year ago"), f("Net interest margin", "3.4%"), f("Bad loans, gross and net", "1.2% and 0.4%"), f("Price to book", "2.2x; five-year median 2.8x", "Now")],
      market: { consensus: "34 Buy / 5 Hold / 1 Sell", avgTarget: "₹1,010", upside: "About 15%", recent: ["Sample Broker raised its target to ₹1,040"] },
      risks: ["Margins keep slipping if deposits stay costly", "Slower home loan growth"], breaks: "Margin below 3.2% for two quarters, or a close below ₹780.",
      method: { target: "₹1,000: just under the analyst average and well under the price-to-book check.", review: "₹780, below this year's lows.", size: "Three Strong and no Weak allows a full position." } }) },
  BHARTIARTL: { name: "Bharti Airtel", sector: "Telecom", about: "Mobile, broadband and enterprise network operator. Sample figures for the demo.", results: { date: wd(24), confirmed: false }, exDiv: undefined,
    last: { period: "last quarter", text: "Revenue per user rose again and debt came down." }, watchFor: ["Revenue per user", "Tariff changes"],
    evidence: ev(-9, ["Strong", "Market leader with rising cash flow."], ["Strong", "Profit up 24% as tariffs rose."], ["OK", "Close to its own five-year average."], ["OK", "Mostly Buy, but limited upside to targets."], {
      fundamentals: [f("Revenue", "+15% on a year ago"), f("Revenue per user", "₹262 a month"), f("Net debt to EBITDA", "1.3x"), f("P/E", "34; five-year median 36", "Now")],
      market: { consensus: "26 Buy / 6 Hold / 2 Sell", avgTarget: "₹2,310", upside: "About 14%" }, risks: ["Tariff increases get delayed", "Spectrum costs"], breaks: "Revenue per user falling for two quarters.",
      method: { target: "₹2,300, the analyst average.", review: "₹1,800, or a drop in revenue per user.", size: "Two Strong and no Weak." } }) },
  BEL: { name: "Bharat Electronics", sector: "Defence", about: "Radars, communication and electronic systems for the armed forces. Sample figures for the demo.", results: { date: wd(20), confirmed: false },
    last: { period: "last quarter", text: "Orders grew faster than sales, so visibility improved." }, watchFor: ["New orders", "Operating margin"],
    evidence: ev(-2, ["Strong", "No debt and high return on equity."], ["Strong", "Order book is about three years of sales."], ["Weak", "Costlier than its own five-year median."], ["OK", "Analysts are positive; upside is moderate."], {
      fundamentals: [f("Revenue", "+18% on a year ago"), f("Operating margin", "27%"), f("Return on equity", "26%", "Last year"), f("P/E", "44; five-year median 36", "Now")],
      market: { consensus: "21 Buy / 4 Hold / 3 Sell", avgTarget: "₹505", upside: "About 18%" }, risks: ["Order delays", "A high valuation leaves little room for a miss"], breaks: "Order inflow below target for the year, or a close below ₹380.",
      method: { target: "₹500, just under the analyst average.", review: "₹380, a level it has held all year.", size: "One Weak score, so about half a full position." } }) },
  NTPC: { name: "NTPC", sector: "Power", about: "India's largest power producer, adding solar and wind. Sample figures for the demo.", results: { date: wd(26), confirmed: false }, exDiv: { date: wd(30), note: "Interim dividend expected (sample)" },
    evidence: ev(-2, ["OK", "Steady regulated returns with high debt."], ["OK", "Profit up 7%; renewables growing faster."], ["Strong", "Cheaper than its private peers."], ["Strong", "Most analysts rate it Buy."], {
      fundamentals: [f("Net profit", "+7% on a year ago"), f("Return on equity", "13%", "Last year"), f("Dividend yield", "2.7%", "Now"), f("P/E", "14; peers about 22", "Now")],
      market: { consensus: "20 Buy / 3 Hold / 1 Sell", avgTarget: "₹378", upside: "About 18%" }, risks: ["Coal supply", "Renewable projects slip"], breaks: "A cut in regulated returns, or a close below ₹290.",
      method: { target: "₹370, just under the analyst average.", review: "₹290.", size: "Two Strong and no Weak." } }) },
  POLYCAB: { name: "Polycab", sector: "Cables and wires", about: "Cables, wires and electrical goods. Sample figures for the demo.",
    evidence: ev(-34, ["Strong", "Market leader with net cash."], ["Strong", "Volumes up on power and housing demand."], ["Weak", "Well above its five-year median."], ["OK", "Positive, with limited upside."], {
      fundamentals: [f("Revenue", "+21% on a year ago"), f("Return on equity", "24%", "Last year"), f("P/E", "48; five-year median 38", "Then")], market: { consensus: "24 Buy / 8 Hold / 4 Sell", avgTarget: "₹7,900" },
      risks: ["Copper prices", "New competitors"], breaks: "Two quarters of falling volumes." }) },
  SRF: { name: "SRF", sector: "Chemicals", about: "Fluorochemicals, packaging films and technical textiles. Sample figures for the demo.", results: { date: wd(19), confirmed: false },
    evidence: ev(-2, ["Strong", "Long record of high returns on capital."], ["OK", "Speciality chemicals are recovering."], ["OK", "In line with its five-year average."], ["OK", "Views are split."], {
      fundamentals: [f("Net profit", "+16% on a year ago"), f("Return on capital", "15%", "Last year"), f("P/E", "42; five-year median 43", "Now")], market: { consensus: "16 Buy / 9 Hold / 6 Sell", avgTarget: "₹3,080", upside: "About 16%" },
      risks: ["Cheap imports", "Weak export demand"], breaks: "Chemical margins below 22%." }) },
};

export const demoCards = (syms: string[]): Item[] => syms.filter((s) => CARDS[s]).map((s) => ({ ...CARDS[s], id: "research_" + s, type: "research", sym: s, date: CARDS[s].evidence?.asOf }) as Research);

export function demoIpos(): Item {
  const list: Ipo[] = [
    { name: "Suryodaya Rooftop Solar", sym: "SURYODAYA", board: "Mainboard", about: "Installs rooftop solar for homes and small factories in eight states (made-up company).", open: wd(-1), close: wd(1), allot: wd(2), list: wd(4), priceLow: 312, priceHigh: 328, lot: 45, sizeCr: 1240, ofsPct: 25,
      verdict: "Apply", why: "Priced about 15% below listed peers, and most of the money goes into new capacity.", subscribed: "Retail 2.1 times after day one",
      evidence: ev(-1, ["OK", "Profitable for four years with moderate debt."], ["Strong", "Revenue up 38% a year for three years."], ["Strong", "P/E 24 at the top of the band; peers about 28."], ["OK", "Two of three brokers say subscribe."], {
        fundamentals: [f("Revenue", "₹1,860 cr, +38%", "Last year"), f("Net profit", "₹142 cr", "Last year"), f("P/E at ₹328", "24; peers about 28", "Now")], risks: ["Depends on state subsidies", "Payments from housing societies are slow"], breaks: "Weak bids from large funds by the last afternoon." }) },
    { name: "Kaveri Valley Foods", sym: "KAVERIFOOD", board: "Mainboard", about: "Packaged snacks and ready-to-cook mixes sold across the south (made-up company).", open: wd(3), close: wd(5), allot: wd(6), list: wd(8), priceLow: 540, priceHigh: 568, lot: 26, sizeCr: 890, ofsPct: 100,
      verdict: "Avoid", why: "All the money goes to selling owners, and the price is above larger, faster-growing peers.",
      evidence: ev(-1, ["OK", "Known brand with thin margins."], ["Weak", "Sales grew only 6% last year."], ["Weak", "P/E 61 against 48 for peers."], ["OK", "Few broker notes so far."], { fundamentals: [f("Revenue", "₹1,120 cr, +6%", "Last year"), f("P/E at ₹568", "61; peers about 48", "Now")], risks: ["Raw material costs", "Two customers bring in 40% of sales"] }) },
    { name: "Deccan Precision Tools", sym: "DECCANTOOL", board: "SME", about: "Cutting tools for car-part makers (made-up company).", open: wd(4), close: wd(6), allot: wd(7), list: wd(9), priceLow: 118, priceHigh: 124, lot: 1000, minLots: 2, sizeCr: 46, ofsPct: 0,
      verdict: "Watch", why: "Decent growth, but the smallest bid is large and SME shares can be hard to sell." },
    { name: "Northstar Diagnostics", sym: "NORTHSTAR", board: "Mainboard", about: "Pathology labs in north India (made-up company).", open: wd(-6), close: wd(-4), allot: wd(-3), list: wd(1), priceLow: 402, priceHigh: 423, lot: 35, sizeCr: 1520, ofsPct: 60, verdict: "Watch", why: "Good business at a full price.", subscribed: "18 times in total" },
    { name: "Vindhya Logistics", sym: "VINDHYALOG", board: "Mainboard", about: "Warehousing and trucking (made-up company).", open: wd(-12), close: wd(-10), allot: wd(-9), list: wd(-6), priceLow: 210, priceHigh: 221, lot: 67, sizeCr: 760, ofsPct: 40, result: { price: 233.4, pct: 5.6 } },
    { name: "Aravalli Housing Finance", sym: "ARAVALLIHF", board: "Mainboard", about: "Small home loans in smaller towns (made-up company).", when: "Approved by the regulator; expected next quarter." },
  ];
  return { id: "ipos_latest", type: "ipos", date: today(), note: "Sample issues: none of these companies are real.", list } as Item;
}

export const demoBriefDetail = (): BriefDetail => ({
  indices: [{ name: "Nifty 50", close: 25901, pct: -0.1 }, { name: "Sensex", close: 84460, pct: -0.2 }, { name: "Nifty Bank", close: 58210, pct: -0.6 }, { name: "Midcap 100", close: 60480, pct: 0.3 }, { name: "Smallcap 100", close: 17890, pct: 0.4 }, { name: "India VIX", close: 11.8, pct: 2.1 }],
  sectors: [{ name: "Pharma", pct: 1.2, why: "Export orders (sample text)" }, { name: "IT", pct: 0.5 }, { name: "Auto", pct: 0.1 }, { name: "Metals", pct: -0.4 }, { name: "Banks", pct: -0.6, why: "Inflation worries (sample text)" }],
  flows: { fii: 420, dii: -310, period: "last session" },
  agenda: [{ date: wd(2), what: "Inflation figures", why: "Above 6% would keep rate hikes in play." }, { date: wd(8), what: "RBI policy decision", why: "Moves banks and other rate-sensitive stocks most." }],
});
