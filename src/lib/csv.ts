import { num, pad, SYM } from "./format";
import type { Items } from "./domain";

export function parseCSV(t: string) {
  const rows: string[][] = []; let r: string[] = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { r.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(f); rows.push(r); r = []; f = ""; }
    else f += c;
  }
  if (f || r.length) { r.push(f); rows.push(r); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export function normDate(s: string) {
  s = String(s).trim().slice(0, 10);
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return s;
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : null;
}

export interface TradeRow { sym: string; date: string; side: "buy" | "sell"; q: number; v: number; tids: string[] }
export type ImportResult =
  | { err: string }
  | { kind: "trades"; list: TradeRow[]; skip: number }
  | { kind: "prices"; list: { sym: string; ltp: number }[] };

export function importCSV(items: Items, text: string): ImportResult {
  const rows = parseCSV(text);
  const hi = rows.findIndex((r) => r.some((c) => /^symbol$|^instrument$/i.test(c.trim())));
  if (hi < 0) return { err: 'Could not find a "symbol" column. Export the tradebook (or holdings) from Zerodha Console as CSV.' };
  const H = rows[hi].map((c) => c.trim().toLowerCase()), col = (n: string[]) => H.findIndex((h) => n.includes(h)), data = rows.slice(hi + 1);
  const iS = col(["symbol", "instrument"]), iT = col(["trade_type", "trade type", "type"]), iQ = col(["quantity", "qty"]),
    iP = col(["price", "trade price"]), iD = col(["trade_date", "trade date", "date"]), iId = col(["trade_id", "trade id"]), iSeg = col(["segment"]);
  if (iT >= 0 && iQ >= 0 && iP >= 0 && iD >= 0) {
    const seen = new Set<string>();
    for (const x of items.values()) ((x as { tids?: string[] }).tids || []).forEach((t) => seen.add(t));
    const g: Record<string, TradeRow> = {}; let skip = 0;
    for (const r of data) {
      const seg = iSeg >= 0 ? (r[iSeg] || "").toUpperCase() : "EQ";
      if (seg && !/EQ/.test(seg)) { skip++; continue; }
      const tid = iId >= 0 ? (r[iId] || "").trim() : null;
      if (tid && seen.has(tid)) { skip++; continue; }
      const d = normDate(r[iD] || ""), s = SYM(r[iS]), side = /s/i.test((r[iT] || "")[0] || "") ? "sell" : "buy", q = num(r[iQ]), p = num(r[iP]);
      if (!d || !s || !q || !p) continue;
      const k = `${s}|${d}|${side}`;
      g[k] ??= { sym: s, date: d, side, q: 0, v: 0, tids: [] };
      g[k].q += q; g[k].v += q * p; if (tid) g[k].tids.push(tid);
    }
    const list = Object.values(g).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.side === "buy" ? -1 : 1));
    return { kind: "trades", list, skip };
  }
  const iC = H.findIndex((h) => /previous closing price|^ltp$|close price|closing price/.test(h));
  if (iC >= 0) {
    const list = data.map((r) => ({ sym: SYM(r[iS]), ltp: num(r[iC]) as number })).filter((x) => x.sym && x.ltp);
    return { kind: "prices", list };
  }
  return { err: "This file has symbols but no trade type, quantity, price and date columns. Use the Console tradebook export for trades, or the holdings export for prices." };
}
