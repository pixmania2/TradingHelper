"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import { openLots } from "@/lib/domain";
import { addD, fd, inr, num, today } from "@/lib/format";
import { DEMO_STATEMENT, demoSymbol } from "@/lib/demo";
import { parseStatement, type StatementRow } from "@/lib/holdings";
import type { Item, Lot } from "@/lib/types";
import { cx, SymBadge, Tag } from "./ui";

const SYMOK = /^[A-Z0-9&_-]{1,20}$/;
type Row = StatementRow & { cost: string };

/**
 * For people whose broker has no API: upload the broker's (or CDSL/NSDL's) holdings statement as CSV.
 * The file is read on the device. Symbols missing from the file are looked up from ISIN or name.
 * Each upload compares the statement with the desk: new shares are added as lots, prices are refreshed,
 * and fewer shares than on the desk is flagged so the sale can be recorded.
 */
export function StatementPanel() {
  const { items, put, flash, demo } = useDesk();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [skipped, setSkipped] = useState<{ name: string; why: string }[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState("");
  const [date, setDate] = useState(addD(today(), -400));
  const last = items.get("statement_sync") as unknown as { at: string; file?: string; count?: number } | undefined;

  const read = async (f: Pick<File, "name" | "text">) => {
    setErr(""); setRows(null); setSkipped([]); setFile(f.name);
    if (/\.(xlsx?|pdf)$/i.test(f.name)) { setErr("This is an Excel or PDF file. Open it and use Save As (or Download as) CSV, then upload the CSV."); return; }
    const r = parseStatement(await f.text());
    if ("err" in r) { setErr(r.err); return; }
    setSkipped(r.skipped);
    let list = r.rows;
    const need = list.filter((x) => !x.sym && (x.isin || x.name));
    if (demo) list = list.map((x) => (x.sym ? x : { ...x, sym: demoSymbol(x.isin) }));
    else if (need.length) {
      setBusy(true);
      try {
        const res = await fetch("/api/market/resolve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: need.map((x) => ({ isin: x.isin, name: x.name })) }) });
        const j = (await res.json()) as { symbols?: Record<string, string | null> };
        list = list.map((x) => (x.sym ? x : { ...x, sym: j.symbols?.[x.isin || x.name] || "" }));
      } catch { /* leave unmatched; the user can type the symbol */ }
      setBusy(false);
    }
    // Fund ISINs with no NSE listing are mutual funds, which the desk doesn't track.
    const mf = list.filter((x) => !x.sym && x.isin.startsWith("INF"));
    if (mf.length) { setSkipped([...r.skipped, ...mf.map((x) => ({ name: x.name, why: "mutual fund (not tracked here)" }))]); list = list.filter((x) => !mf.includes(x)); }
    if (!list.length) { setErr("Only mutual funds in this file. The desk tracks shares and ETFs."); return; }
    setRows(list.map((x) => ({ ...x, cost: x.avg != null ? String(x.avg) : "" })));
  };

  const deskQty = new Map<string, number>();
  for (const l of openLots(items)) deskQty.set(l.sym, (deskQty.get(l.sym) || 0) + l.qty);
  const view = (rows || []).map((r) => ({ r, ok: SYMOK.test(r.sym), diff: r.qty - (deskQty.get(r.sym) || 0) }));
  const adds = view.filter((v) => v.ok && v.diff > 1e-6);
  const fewer = rows ? [...deskQty].filter(([s, q]) => q - (rows.find((r) => r.sym === s)?.qty || 0) > 1e-6) : [];
  const unmatched = view.filter((v) => !v.ok).length;
  const noCost = adds.filter((v) => !(num(v.r.cost)! > 0)).length;

  const set = (i: number, k: "sym" | "cost", v: string) => setRows((rs) => rs && rs.map((r, j) => (j === i ? { ...r, [k]: k === "sym" ? v.toUpperCase().replace(/\s/g, "") : v } : r)));

  const apply = async () => {
    if (!rows) return;
    if (!date) { setErr("Pick roughly when these were bought."); return; }
    if (noCost) { setErr(`Enter the average buy price for ${noCost} stock${noCost > 1 ? "s" : ""} (your broker's app shows it as "avg" or "buy price").`); return; }
    const t = today(), stamp = Date.now().toString(36);
    const lots = adds.map(({ r, diff }, i) => ({ id: `st${stamp}${i}`, type: "lot", sym: r.sym, kind: "Stock", qty: diff, orig: diff, price: num(r.cost)!, date, dateApprox: true, ref: "statement" }) as Lot);
    const prices = view.filter((v) => v.ok && v.r.ltp).map(({ r }) => ({ id: "px_" + r.sym, type: "px", sym: r.sym, ltp: r.ltp!, at: t }) as Item);
    await put(...lots, ...prices, { id: "statement_sync", type: "statement", at: new Date().toISOString(), file, count: view.filter((v) => v.ok).length } as unknown as Item);
    flash(`Statement read: ${lots.length ? `${lots.length} holding${lots.length > 1 ? "s" : ""} added` : "holdings already match"}${prices.length ? `, ${prices.length} prices updated` : ""}.`);
    setRows(null); setFile("");
  };

  return (
    <section className="relative mb-7 overflow-hidden rounded-3xl border border-line bg-panel p-4 shadow-card md:mb-10 md:p-5">
      <div className="pointer-events-none absolute -top-20 -right-20 size-56 rounded-full bg-brand/15 blur-3xl" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-brand text-white" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></svg>
          </span>
          <div>
            <p className="eyebrow">Holdings statement · CSV</p>
            <h2 className="text-xl">Update from your statement</h2>
          </div>
        </div>
        <label className={cx("btn btn-sm btn-pri cursor-pointer", busy && "opacity-60")}>
          {busy ? "Reading…" : "Upload CSV"}
          <input type="file" accept=".csv,text/csv,text/plain,.txt" className="sr-only" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) read(f); }} />
        </label>
      </div>
      {!rows && <p className="mute mt-3">Download the holdings statement from your broker&apos;s app or website as CSV and upload it here, once a month or after you buy or sell. It&apos;s read on this phone; only the stock, quantity and prices are saved.{last ? ` Last updated ${fd(last.at.slice(0, 10))}.` : ""}</p>}
      {!rows && demo && <button className="btn btn-sm mt-3" onClick={() => void read({ name: DEMO_STATEMENT.name, text: async () => DEMO_STATEMENT.text })}>Try a sample statement →</button>}
      {err && <p className="mt-3 rounded-xl bg-hotsoft px-3 py-2 text-sm font-semibold text-hot" role="alert">{err}</p>}
      {rows && <div className="mt-4 grid gap-4 animate-rise">
        <div>
          <p className="eyebrow mb-2">Statement vs your desk · {file}</p>
          <div className="grid gap-1.5">{view.map(({ r, ok, diff }, i) => (
            <div key={i} className="flex flex-wrap items-center gap-3 rounded-xl bg-panel2 px-3 py-2">
              {ok ? <SymBadge sym={r.sym} size="size-8" /> : <span className="grid size-8 place-items-center rounded-lg bg-hotsoft text-hot">?</span>}
              <div className="min-w-0 flex-1">
                {ok ? <b>{r.sym}</b> : <input aria-label={`NSE symbol for ${r.name}`} className="!py-1 !text-sm" placeholder="Type NSE symbol" value={r.sym} onChange={(e) => set(i, "sym", e.target.value)} />}
                <p className="truncate text-xs text-mute">{r.name !== r.sym ? `${r.name} · ` : ""}statement {r.qty} · desk {deskQty.get(r.sym) || 0}{r.ltp ? ` · last ${inr(r.ltp, 2)}` : ""}</p>
              </div>
              <Tag tone={!ok ? "hot" : Math.abs(diff) < 1e-6 ? "ok" : "warn"}>{!ok ? "No match" : Math.abs(diff) < 1e-6 ? "Matches" : diff > 0 ? `+${diff} new` : `${diff}`}</Tag>
              {ok && diff > 1e-6 && <label className="flex w-full items-center gap-2 pl-11 text-xs text-mute">Average buy price ₹<input className="!w-28 !py-1 !text-sm" inputMode="decimal" placeholder="needed" value={r.cost} onChange={(e) => set(i, "cost", e.target.value)} /></label>}
            </div>
          ))}</div>
          {unmatched > 0 && <p className="mt-2 text-xs text-mute">{unmatched} row{unmatched > 1 ? "s" : ""} couldn&apos;t be matched to an NSE stock. Type the symbol (as on NSE, e.g. HDFCBANK) or leave it out.</p>}
          {fewer.length > 0 && <p className="mt-2 text-xs text-mute">Fewer shares in the statement than on your desk for {fewer.map(([s]) => s).join(", ")}. If you sold, record the sale from the holding below so profit and tax stay right.</p>}
          {skipped.length > 0 && <p className="mt-2 text-xs text-mute">Skipped {skipped.length}: {skipped.slice(0, 4).map((s) => `${s.name} (${s.why})`).join(", ")}{skipped.length > 4 ? "…" : ""}.</p>}
        </div>
        {adds.length > 0 && <div className="rounded-2xl border border-accent/40 bg-accentsoft/60 p-3.5">
          <p className="text-sm">Statements don&apos;t say when you bought, so new holdings are added at the average price with this date, marked approximate. Change a date later from the holding if you know it (it matters for short vs long term tax).</p>
          <label className="mt-2 block text-[13px] font-semibold text-mute">Bought around<input className="mt-1 font-normal" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-pri" onClick={apply}>{adds.length ? `Add ${adds.length} holding${adds.length > 1 ? "s" : ""} and update prices` : "Update prices"}</button>
          <button className="btn" onClick={() => { setRows(null); setErr(""); }}>Cancel</button>
        </div>
      </div>}
    </section>
  );
}
