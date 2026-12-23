"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import { useSheet } from "./sheet";
import { FormSheet, InfoActions, type Values } from "./form";
import { all, capitalInfo, cfg, eligibleQty, fifoSell, IDEA_STATUS, KINDS, lotInfo, needsPreclear, nextStage, planBought, plan, px, relock, tradeCount, tradeInfo, type Items } from "@/lib/domain";
import { importCSV, type ImportResult } from "@/lib/csv";
import { fd, SYM, today } from "@/lib/format";
import type { Capital, DeskEvent, Doc, Idea, Item, Kind, Lot, Note, PlanItem, Side, Trade } from "@/lib/types";

const s = (v: Values[string]) => (v == null ? "" : String(v));
const n = (v: Values[string]) => (typeof v === "number" ? v : null);

export function useActions() {
  const { items, put, del, flash } = useDesk();
  const { open, close } = useSheet();

  const idea = (o: Partial<Idea> = {}) => open(o.id ? "Edit idea" : "New trade idea",
    <FormSheet fields={[
      { k: "sym", label: "NSE symbol", value: o.sym, ph: "e.g. HAL" },
      { k: "theme", label: "Theme or niche", value: o.theme, ph: "e.g. Defence capex" },
      { k: "thesis", label: "Thesis: why will this be worth more in 2 to 12 months?", type: "area", wide: true, value: o.thesis },
      { k: "entry", label: "Entry price (₹)", type: "number", value: o.entry },
      { k: "target", label: "Target (₹)", type: "number", value: o.target },
      { k: "stop", label: "Exit if it falls to (₹)", type: "number", value: o.stop },
      { k: "status", label: "Status", type: "select", options: IDEA_STATUS, value: o.status || "Watching" },
      { k: "trigger", label: 'Catalyst or "why now"', wide: true, value: o.trigger, ph: "e.g. Q3 results on 10 Feb, order book growth" },
      { k: "c1", label: `I can hold this for at least ${cfg(items).holdDays} days even if it falls`, type: "check", value: o.c1 },
      { k: "c2", label: "I know my exit plan (target and stop) before buying", type: "check", value: o.c2 },
      { k: "c3", label: "It is not on my firm's restricted list", type: "check", value: o.c3 },
      { k: "ask", label: "Ask Claude to check this idea (and any documents) in the next morning run", type: "check", value: o.id ? o.ask : true },
    ]} onSave={(v) => {
      if (!v.sym) return "Add a symbol.";
      put({ ...o, ...v, id: o.id || "", type: "idea", sym: SYM(s(v.sym)), created: o.created || today() } as Idea);
    }} />);

  const trade = (o: Partial<Trade> = {}) => {
    const st = o.status ? tradeInfo(o as Trade).st : "Planned";
    open(o.id ? "Edit trade" : "New trade", <FormSheet fields={[
      { k: "sym", label: "Symbol", value: o.sym },
      { k: "side", label: "Action", type: "select", options: ["Buy", "Sell", "Apply IPO"], value: o.side || "Buy" },
      { k: "kind", label: "Security type", type: "select", options: KINDS, value: o.kind || "Stock" },
      { k: "status", label: "Stage", type: "select", options: needsPreclear(items) ? ["Planned", "Pre-cleared", "Order entered", "Cancelled"] : ["Planned", "Order entered", "Cancelled"], value: st === "Executed" ? "Order entered" : st },
      { k: "qty", label: "Quantity", type: "number", value: o.qty },
      { k: "price", label: "Limit / expected price (₹)", type: "number", value: o.price },
      ...(needsPreclear(items) ? [{ k: "preDate", label: "Pre-cleared on (if done)", type: "date" as const, value: o.preDate || o.apprDate }] : []),
      { k: "note", label: "Note", value: o.note },
    ]} onSave={(v) => {
      if (!v.sym) return "Add a symbol.";
      const sym = SYM(s(v.sym));
      if (needsPreclear(items) && (v.status === "Pre-cleared" || v.status === "Order entered") && !v.preDate) v.preDate = today();
      if (v.side === "Sell") {
        const e = eligibleQty(items, sym, today());
        if (!e.ok && !e.lock) return `You hold no ${sym}.`;
        if (n(v.qty) && n(v.qty)! > e.ok) flash(e.lock ? `All ${e.lock} ${sym} shares are locked until ${fd(e.next)} (${cfg(items).holdDays} days from your latest buy).` : `You hold only ${e.ok} ${sym} shares.`);
      }
      if (!o.id) { const tc = tradeCount(items); if (tc.cap && tc.left <= 0) flash(`Heads up: you've used all ${tc.cap} trades for ${tc.label}. Executing this would break the limit.`); else if (tc.cap && tc.left <= 5) flash(`${tc.left} trades left this quarter.`); }
      put({ ...o, ...v, id: o.id || "", type: "clr", sym, reqDate: o.reqDate || today() } as Trade);
    }} />);
  };

  const markBought = (sym: string): Item[] => {
    const i = all<Idea>(items, "idea").find((x) => x.sym === sym && x.status !== "Dropped");
    return i && i.status !== "Bought" ? [{ ...i, status: "Bought" }] : [];
  };

  const lot = (o: Partial<Lot> = {}, from?: Trade) => open(o.id ? "Edit lot" : from ? `Order executed: ${o.sym}` : "Record a buy",
    <FormSheet fields={[
      { k: "sym", label: "Symbol", value: o.sym },
      { k: "kind", label: "Security type", type: "select", options: KINDS, value: o.kind || "Stock" },
      { k: "qty", label: "Quantity", type: "number", value: o.qty },
      { k: "price", label: "Buy price (₹)", type: "number", value: o.price },
      { k: "date", label: "Trade date (allotment date for an IPO)", type: "date", value: o.date || today() },
      { k: "nifty", label: "Nifty 50 on that day (optional)", type: "number", value: o.nifty },
    ]} onSave={(v) => {
      if (!v.sym || !v.qty || !v.price || !v.date) return "Symbol, quantity, price and date are needed.";
      const sym = SYM(s(v.sym));
      const w: Item[] = [{ ...o, ...v, id: o.id || "", type: "lot", sym, kind: v.kind as Kind, orig: o.orig || n(v.qty)! } as Lot];
      if (from) w.push({ ...from, status: "Executed", execDate: s(v.date), qty: n(v.qty), price: n(v.price) });
      put(...w, ...markBought(sym));
    }} />);

  const sale = (sym: string, from?: Trade) => {
    const e = eligibleQty(items, sym, today());
    open(`${from ? "Order executed" : "Record a sale"}: ${sym}`, <FormSheet
      intro={<p className="mute mb-3">{e.lock ? `All ${e.lock} shares are locked until ${fd(e.next)}.` : `${e.ok} shares can be sold today.`} Lots are matched oldest first (FIFO), which is how your demat account treats them.</p>}
      fields={[
        { k: "qty", label: "Quantity", type: "number", value: from?.qty ?? e.ok },
        { k: "price", label: "Sell price (₹)", type: "number", value: from?.price ?? px(items, sym) },
        { k: "date", label: "Trade date", type: "date", value: today() },
        { k: "nifty", label: "Nifty 50 that day (optional)", type: "number" },
      ]} onSave={(v) => {
        const qty = n(v.qty), price = n(v.price), date = s(v.date);
        if (!qty || !price) return "Quantity and price are needed.";
        const q = eligibleQty(items, sym, date);
        if (qty > q.ok) return q.lock ? `All ${q.lock} shares were locked on that date. They unlock on ${fd(q.next)}, ${cfg(items).holdDays} days from the latest buy.` : `You held only ${q.ok} shares on that date.`;
        const r = fifoSell(items, { sym, qty, price, date, nifty: n(v.nifty), ref: from?.id });
        if (from) r.writes.push({ ...from, status: "Executed", execDate: date, qty, price });
        put(...r.writes);
      }} />);
  };

  const event = (o: Partial<DeskEvent> = {}) => open(o.id ? "Edit event" : "Add an upcoming event", <FormSheet fields={[
    { k: "date", label: "Date", type: "date", value: o.date || today() },
    { k: "sym", label: "Symbol (optional)", value: o.sym },
    { k: "kind", label: "Type", type: "select", options: ["Results", "Ex-dividend", "Split/Bonus", "Board meeting", "AGM", "Policy/Macro", "Other"], value: o.kind },
    { k: "note", label: "Note", wide: true, value: o.note },
  ]} onSave={(v) => { if (!v.date) return "Pick a date."; put({ ...o, ...v, id: o.id || "", type: "event", sym: SYM(s(v.sym)) } as DeskEvent); }} />);

  const note = (o: Partial<Note> = {}) => open(o.id ? "Edit note" : "Market note", <FormSheet fields={[
    { k: "date", label: "Date", type: "date", value: o.date || today() },
    { k: "text", label: "What happened, what you think it means", type: "area", wide: true, value: o.text },
  ]} onSave={(v) => { if (!v.text) return "Write something first."; put({ ...o, ...v, id: o.id || "", type: "note" } as Note); }} />);

  const remove = (o: Item) => {
    const what = o.type === "lot" ? "lot" : o.type === "clr" ? "trade" : o.type;
    open("Delete this?", <div>
      <p className="mb-3">{("sym" in o && o.sym) || ("name" in o && o.name) || ""} {what === "doc" ? "document" : what} will be removed{o.type === "idea" ? ", with its documents" : ""}.</p>
      <div className="flex gap-2"><button className="btn btn-pri" onClick={() => {
        del(o.id);
        if (o.type === "idea") for (const d of all<Doc>(items, "doc").filter((d) => d.ideaId === o.id)) del(d.id);
        close();
      }}>Delete</button><button className="btn" onClick={close}>Keep</button></div>
    </div>);
  };

  const advance = (o: Trade) => {
    const nx = nextStage(tradeInfo(o).st, needsPreclear(items));
    if (nx === "Executed") {
      if (o.side === "Sell") sale(o.sym, o);
      else lot({ sym: o.sym, kind: o.side === "Apply IPO" ? "IPO" : o.kind, qty: o.qty ?? undefined, price: o.price ?? undefined, date: today() }, o);
      return;
    }
    put({ ...o, status: nx, ...(nx === "Pre-cleared" ? { preDate: today() } : { orderDate: today() }) });
  };

  const fromIdea = (o: Idea) => {
    const c = cfg(items), q = c.capital && o.entry ? Math.floor(c.capital * c.maxPct / 100 / o.entry) : null;
    trade({ sym: o.sym, side: "Buy", qty: q || null, price: o.entry || px(items, o.sym), reqDate: today(), status: "Planned" });
    if (o.status !== "Ready") put({ ...o, status: "Ready" });
  };

  const fromPlan = (i: PlanItem) => trade({ sym: i.sym, side: "Buy" as Side, kind: i.kind || "Stock", qty: i.qty - planBought(items, i.sym) || i.qty,
    price: i.entryHigh, reqDate: today(), status: "Planned", note: `From plan: entry ₹${i.entryLow}–${i.entryHigh}` });

  const startSale = (sym: string) => trade({ sym, side: "Sell", qty: eligibleQty(items, sym, today()).ok, price: px(items, sym), status: "Planned" });

  /** Saves capital entries and keeps settings.capital equal to the new total. */
  const saveCapital = (...list: Capital[]) => {
    const ci = capitalInfo(items), w: Item[] = [];
    if (ci.virtualBase) w.push({ ...ci.entries[0], id: "cap_base" } as Capital);
    const ids = list.map((x) => (x.id ? x : { ...x, id: "cap_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }));
    w.push(...ids);
    const next = new Map(items); w.forEach((x) => next.set(x.id, x));
    w.push({ ...cfg(items), capital: capitalInfo(next).total });
    return put(...w);
  };

  const money = (o: Partial<Capital> = {}) => {
    if (o.kind === "withdraw") return withdraw(o);
    open(o.id ? "Edit capital entry" : "Add money to invest", <FormSheet
      intro={!o.id ? <p className="mute mb-4">Record money you&apos;re setting aside for investing. Claude adds it to the plan on the next weekday morning run, and you&apos;ll see the change here.</p> : undefined}
      fields={[
        { k: "amount", label: "Amount (₹)", type: "number", value: o.amount, ph: "e.g. 10000" },
        { k: "date", label: "Date", type: "date", value: o.date || today() },
        { k: "note", label: "Note (optional)", wide: true, value: o.note, ph: "e.g. December bonus" },
      ]} onSave={(v) => {
        const amount = n(v.amount);
        if (!amount || amount <= 0) return "Enter an amount.";
        saveCapital({ ...o, id: o.id || "", type: "capital", kind: "add", amount, date: s(v.date) || today(), note: s(v.note) } as Capital);
        if (!o.id) flash(`Added ₹${amount.toLocaleString("en-IN")}. Claude will fold it into the plan on the next morning run.`);
      }} />);
  };

  const withdraw = (o: Partial<Capital> = {}) => {
    const ci = capitalInfo(items);
    open(o.id ? "Edit withdrawal" : "Take money out", <FormSheet
      intro={!o.id ? <p className="mute mb-4">Tell the desk how much you&apos;ll need and by when. From the next morning run, Claude plans around it: no new buys that would still be locked on that date, and which lots to sell (only ones past the 60-day lock) if cash won&apos;t cover it. You&apos;ll still pre-clear any sale.</p> : undefined}
      fields={[
        { k: "amount", label: "Amount (₹)", type: "number", value: o.amount, ph: "e.g. 15000" },
        { k: "by", label: "Needed by", type: "date", value: o.by || "" },
        { k: "note", label: "What it's for (optional)", wide: true, value: o.note, ph: "e.g. Trip in March" },
      ]} onSave={(v) => {
        const amount = n(v.amount), by = s(v.by);
        if (!amount || amount <= 0) return "Enter an amount.";
        if (!by) return "Pick the date you need it by.";
        if (by < today() && !o.id) return "Pick a date from today on.";
        const avail = ci.total - ci.reserved + (o.id ? o.amount || 0 : 0);
        if (amount > avail + 0.5) return `That's more than your capital: ₹${Math.round(avail).toLocaleString("en-IN")} is free to withdraw.`;
        saveCapital({ ...o, id: o.id || "", type: "capital", kind: "withdraw", amount, by, date: o.date || today(), note: s(v.note), done: o.done || false } as Capital);
        if (!o.id) flash(`Withdrawal of ₹${amount.toLocaleString("en-IN")} by ${fd(by)} noted. Claude will plan for it on the next morning run.`);
      }} />);
  };

  const markWithdrawn = (o: Capital) => open("Mark as withdrawn?", <div>
    <p className="mb-4">₹{o.amount.toLocaleString("en-IN")} leaves your investing capital today. Do this once the money has actually moved out of your Zerodha account.</p>
    <div className="flex gap-2"><button className="btn btn-pri" onClick={() => { saveCapital({ ...o, done: true, doneDate: today() }); close(); }}>Mark withdrawn</button><button className="btn" onClick={close}>Not yet</button></div>
  </div>);

  const removeMoney = (o: Capital) => open("Remove this entry?", <div>
    <p className="mb-4">The {o.kind === "withdraw" ? "withdrawal" : "entry"} of ₹{o.amount.toLocaleString("en-IN")} ({fd(o.date)}) will be removed.</p>
    <div className="flex gap-2"><button className="btn btn-pri" onClick={() => {
      const next = new Map(items); next.delete(o.id);
      del(o.id); put({ ...cfg(items), capital: capitalInfo(next).total }); close();
    }}>Remove</button><button className="btn" onClick={close}>Keep</button></div>
  </div>);

  const importDialog = () => open("Import from Zerodha Console", <ImportBody items={items} />);
  const backup = () => open("Backup and restore", <BackupBody items={items} />);

  return { money, withdraw, markWithdrawn, removeMoney, idea, trade, lot, sale, event, note, remove, advance, fromIdea, fromPlan, startSale, importDialog, backup,
    cancel: (o: Trade) => put({ ...o, status: "Cancelled" }), plan: () => plan(items), lotInfo: (l: Lot) => lotInfo(items, l) };
}

function ImportBody({ items }: { items: Items }) {
  const { put, flash } = useDesk();
  const { close } = useSheet();
  const [r, setR] = useState<ImportResult | null>(null);
  const doImport = async () => {
    if (!r || "err" in r) return;
    if (r.kind === "prices") {
      await put(...r.list.map((x) => ({ id: "px_" + x.sym, type: "px", sym: x.sym, ltp: x.ltp, at: today() }) as Item));
      close(); flash(`Updated ${r.list.length} prices.`); return;
    }
    // Apply in date order against a working copy so sells match the buys from the same file.
    const work = new Map(items); const writes: Item[] = []; let un = 0, k = 0;
    const tmpId = () => `imp${Date.now().toString(36)}${(k++).toString(36)}`;
    for (const x of r.list) {
      const p = +(x.v / x.q).toFixed(4);
      if (x.side === "buy") { const l = { id: tmpId(), type: "lot", sym: x.sym, qty: x.q, orig: x.q, price: p, date: x.date, tids: x.tids, ref: "" } as Lot; work.set(l.id, l); writes.push(l); }
      else {
        const f = fifoSell(work, { sym: x.sym, qty: x.q, price: p, date: x.date, tids: x.tids });
        for (const w of f.writes) { if (!w.id) w.id = tmpId(); work.set(w.id, w); writes.push(w); }
        un += f.left;
      }
    }
    const last = new Map(writes.map((w) => [w.id, w]));
    await put(...last.values());
    close(); flash(`Imported ${r.list.length} trades.${un ? ` ${un} sold shares had no matching buy in this file; import an earlier tradebook too.` : ""}`);
  };
  return <div>
    <p className="mute mb-3">Console, then Reports, then Tradebook (equity), choose dates, download CSV. Buys become lots and sells are matched oldest first. Rows already imported are skipped. A Console holdings CSV updates prices instead. The file is read on your phone; only the parsed trades are saved.</p>
    <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setR(importCSV(items, await f.text())); }} />
    {r && "err" in r && <p className="mt-3 text-sm font-semibold text-hot">{r.err}</p>}
    {r && !("err" in r) && r.kind === "prices" && <p className="mt-3">{r.list.length} prices found.</p>}
    {r && !("err" in r) && r.kind === "trades" && <div className="mt-3">
      <p>{r.list.filter((x) => x.side === "buy").length} buy lots and {r.list.filter((x) => x.side === "sell").length} sells ready{r.skip ? ` (${r.skip} rows skipped: already imported or not equity)` : ""}.</p>
      <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>{r.list.slice(0, 30).map((x, i) =>
        <tr key={i} className="border-b border-line"><td className="py-1.5">{fd(x.date)}</td><td>{x.sym}</td><td>{x.side}</td><td className="text-right">{x.q}</td><td className="text-right">{(x.v / x.q).toFixed(2)}</td></tr>)}</tbody></table></div>
      {r.list.length > 30 && <p className="mute">…and {r.list.length - 30} more</p>}
    </div>}
    <InfoActions>{r && !("err" in r) && r.list.length > 0 && <button className="btn btn-pri" onClick={doImport}>{r.kind === "prices" ? "Update prices" : "Import"}</button>}</InfoActions>
  </div>;
}

function BackupBody({ items }: { items: Items }) {
  const { put, flash } = useDesk();
  const { close } = useSheet();
  const [text, setText] = useState(() => JSON.stringify([...items.values()], null, 1));
  const [msg, setMsg] = useState(""); const [copied, setCopied] = useState(false);
  return <div>
    <p className="mute mb-3">Copy this text somewhere safe. To restore, paste a backup and press Restore; items with the same id are replaced.</p>
    <textarea className="min-h-[220px] font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
    {msg && <p className="text-sm font-semibold text-hot">{msg}</p>}
    <InfoActions>
      <button className="btn btn-pri" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setMsg("Copy was blocked: select the text and copy it."); } }}>{copied ? "Copied" : "Copy"}</button>
      <button className="btn" onClick={() => { try { const a = JSON.parse(text); if (!Array.isArray(a)) throw 0; const ok = a.filter((o) => o && o.id && o.type); put(...ok); close(); flash(`Restored ${ok.length} items.`); } catch { setMsg("That is not a valid backup."); } }}>Restore</button>
    </InfoActions>
  </div>;
}
