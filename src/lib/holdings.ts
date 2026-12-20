import { num, SYM } from "./format";

/**
 * Reads a holdings statement exported from any Indian broker or depository (Zerodha Console, Groww,
 * Upstox, Angel One, ICICI Direct, HDFC Securities, Kotak, CDSL/NSDL demat statements, and so on).
 * Every export names its columns differently, so columns are found by their header text.
 * The file never leaves the browser; only the parsed rows are used.
 */
export interface StatementRow {
  /** NSE symbol if the file has one (or once resolved from the ISIN or name). */
  sym: string;
  isin: string;
  name: string;
  qty: number;
  /** Average buy price, when the file gives it (or buy value ÷ quantity). */
  avg: number | null;
  /** Last or closing price, when the file gives it. */
  ltp: number | null;
}
export interface StatementResult { rows: StatementRow[]; skipped: { name: string; why: string }[] }

const ISIN = /^IN[A-Z0-9]{9}\d$/;
const norm = (s: string) => s.trim().toLowerCase().replace(/[._()*:#]/g, " ").replace(/\s+/g, " ").trim();

// Header text each column goes by, in order of preference. Matched after norm().
const COLS = {
  sym: ["symbol", "trading symbol", "tradingsymbol", "stock symbol", "scrip symbol", "nse symbol", "scrip code", "scrip", "ticker", "instrument"],
  isin: ["isin", "isin code", "isin no", "isin number"],
  name: ["company name", "stock name", "security name", "security", "name", "scrip name", "company", "stock", "instrument name", "security description", "description"],
  qty: ["quantity", "qty", "quantity available", "total quantity", "total qty", "net qty", "net quantity", "current bal", "current balance", "free bal", "free balance",
    "free qty", "holding qty", "holdings", "balance", "available qty", "shares", "no of shares", "units", "beneficiary balance", "total balance", "dp qty", "demat qty"],
  avg: ["average price", "avg price", "average cost", "avg cost", "average cost price", "avg cost price", "average buy price", "avg buy price", "buy avg", "buy average",
    "buy avg price", "average rate", "avg rate", "purchase price", "buy price", "cost price", "avg trading price"],
  cost: ["buy value", "invested value", "invested amount", "investment", "investment value", "cost value", "total cost", "purchase value", "amount invested", "invested"],
  ltp: ["ltp", "last price", "last traded price", "closing price", "close price", "previous closing price", "current price", "market price", "current market price", "cmp", "rate", "market rate", "price"],
};
type Col = keyof typeof COLS;

function delimiter(text: string) {
  const sample = text.split(/\r?\n/).slice(0, 40).join("\n");
  const count = (d: string) => sample.split(d).length;
  return [",", ";", "\t", "|"].sort((a, b) => count(b) - count(a))[0];
}

export function parseRows(t: string, d = delimiter(t)) {
  const rows: string[][] = []; let r: string[] = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === d) { r.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(f); rows.push(r); r = []; f = ""; }
    else f += c;
  }
  if (f || r.length) { r.push(f); rows.push(r); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

function findCols(header: string[]) {
  const H = header.map(norm), used = new Set<number>(), at: Partial<Record<Col, number>> = {};
  // Exact names first, then "starts with" (e.g. "quantity (free)"), so "price" can't steal "average price".
  for (const pass of ["exact", "prefix"] as const)
    for (const k of Object.keys(COLS) as Col[]) {
      if (at[k] != null) continue;
      for (const n of COLS[k]) {
        const i = H.findIndex((h, j) => !used.has(j) && (pass === "exact" ? h === n : h.startsWith(n + " ")));
        if (i >= 0) { at[k] = i; used.add(i); break; }
      }
    }
  return at;
}

export function parseStatement(text: string): StatementResult | { err: string } {
  const rows = parseRows(text.replace(/^\uFEFF/, ""));
  // The header is the first row (within the top 40, below any title or account lines) with a quantity column and a way to name the stock.
  let hi = -1, at: Partial<Record<Col, number>> = {};
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const c = findCols(rows[i]);
    if (c.qty != null && (c.sym != null || c.isin != null || c.name != null)) { hi = i; at = c; break; }
  }
  if (hi < 0) return { err: "Couldn't find the columns in this file. It needs a quantity column and a symbol, ISIN or company name column. If it came as Excel, open it and Save As CSV." };
  const out: StatementRow[] = [], skipped: StatementResult["skipped"] = [];
  const get = (r: string[], k: Col) => (at[k] != null ? r[at[k]!] || "" : "");
  for (const r of rows.slice(hi + 1)) {
    const rawSym = get(r, "sym"), isin = get(r, "isin").toUpperCase().replace(/\s/g, ""), name = get(r, "name") || rawSym || isin;
    if (/^(grand\s*)?total|^sub\s*total|^net\b/i.test(name) || /^total/i.test(r[0] || "")) continue;
    const qty = num(get(r, "qty"));
    if (!qty || qty <= 0) { if (name && qty === 0) skipped.push({ name, why: "zero quantity" }); continue; }
    if (isin && !ISIN.test(isin)) { skipped.push({ name, why: "not an Indian security" }); continue; }
    // Symbols like "RELIANCE-EQ", "NSE:TCS" or "INFY.NS" become plain NSE symbols. A number is a BSE code, not a symbol.
    let sym = SYM(rawSym).replace(/^(NSE|BSE)[:\-]/, "").replace(/\.(NS|BO)$/, "").replace(/-(EQ|BE|BZ|SM|ST)$/, "");
    if (/^\d+$/.test(sym) || !/^[A-Z0-9&_-]{1,20}$/.test(sym)) sym = "";
    if (!sym && !isin && !name) continue;
    // INF ISINs are funds: listed ETFs (NIFTYBEES, GOLDBEES) are kept; mutual funds drop out when no NSE symbol is found.
    let avg = num(get(r, "avg"));
    const cost = num(get(r, "cost"));
    if ((!avg || avg <= 0) && cost && cost > 0) avg = cost / qty;
    const ltp = num(get(r, "ltp"));
    out.push({ sym, isin, name, qty, avg: avg && avg > 0 ? +avg.toFixed(4) : null, ltp: ltp && ltp > 0 ? ltp : null });
  }
  // A statement can list one stock on several rows (e.g. free and pledged, or two demat accounts): add them up.
  const merged = new Map<string, StatementRow>();
  for (const r of out) {
    const k = r.isin || r.sym || r.name.toUpperCase(), m = merged.get(k);
    if (!m) { merged.set(k, { ...r }); continue; }
    const q = m.qty + r.qty;
    m.avg = m.avg != null && r.avg != null ? +((m.avg * m.qty + r.avg * r.qty) / q).toFixed(4) : m.avg ?? r.avg;
    m.qty = q; m.ltp = m.ltp ?? r.ltp; m.sym = m.sym || r.sym;
  }
  if (!merged.size) return { err: skipped.length ? `Nothing to import: ${skipped.length} rows were skipped (${[...new Set(skipped.map((s) => s.why))].join(", ")}).` : "No holdings found under the header row." };
  return { rows: [...merged.values()], skipped };
}
