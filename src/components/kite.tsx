"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDesk } from "@/lib/store";
import { all, fifoSell, openLots, tradeInfo } from "@/lib/domain";
import { addD, inr, today } from "@/lib/format";
import { useSheet } from "./sheet";
import { FormSheet } from "./form";
import type { KiteSync, KiteTrade } from "@/lib/kite/types";
import { demoKite } from "@/lib/demo";
import type { Idea, Item, Lot, Trade } from "@/lib/types";
import { cx, SymBadge, Tag } from "./ui";

type Status = { configured: boolean; connected: boolean } | null;

export function KitePanel() {
  const { items, put, flash, name, demo } = useDesk();
  const { open } = useSheet();
  const q = useSearchParams();
  const [st, setSt] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<KiteSync | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (demo) { setSt({ configured: true, connected: sessionStorage.getItem("td-demo-kite") === "1" }); return; }
    fetch("/api/kite/sync", { cache: "no-store" }).then((r) => r.json()).then(setSt).catch(() => setSt({ configured: false, connected: false }));
    const k = q.get("kite");
    if (k === "error") setErr(q.get("msg") || "Kite login failed.");
    if (k === "cancelled") setErr("Kite login was cancelled.");
  }, [q, demo]);

  const seen = new Set<string>();
  for (const x of items.values()) ((x as { tids?: string[] }).tids || []).forEach((t) => seen.add(t));

  const sync = async () => {
    setBusy(true); setErr("");
    try {
      let d: KiteSync;
      if (demo) { await new Promise((r) => setTimeout(r, 700)); d = demoKite(demo); }
      else {
        const r = await fetch("/api/kite/sync", { method: "POST" });
        const j = await r.json();
        if (!r.ok) { if (j.expired) setSt((s) => s && { ...s, connected: false }); throw new Error(j.error || "Sync failed"); }
        d = j as KiteSync;
      }
      setData(d);
      // Prices from holdings, then today's positions (new buys), then today's fill price as a last resort.
      const ltp = new Map<string, number>();
      for (const t of d.trades) if (t.price) ltp.set(t.sym, t.price);
      for (const x of d.positions || []) ltp.set(x.sym, x.ltp);
      for (const h of d.holdings) if (h.ltp) ltp.set(h.sym, h.ltp);
      const prev = new Map(d.holdings.filter((h) => h.close).map((h) => [h.sym, h.close!]));
      const prices: Item[] = [...ltp].map(([sym, v]) => ({ id: "px_" + sym, type: "px", sym, ltp: v, at: today(), ...(prev.has(sym) ? { prev: prev.get(sym) } : {}) }) as Item);
      const fixes = fillPrices(d.trades);
      await put(...prices, ...fixes.writes, { id: "kite_sync", type: "kite", at: d.at, user: d.user, ...(d.cash != null ? { cash: d.cash, cashAt: d.at } : {}) } as unknown as Item);
      flash(`Synced with Kite: ${prices.length} prices updated${d.cash != null ? `, ${inr(d.cash)} idle cash` : ""}${fixes.syms.length ? `. Buy/sell prices set to your actual fills for ${fixes.syms.join(", ")}` : ""}.`);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  /**
   * Trades marked Executed by hand carry the planned limit price. When today's Kite fills match one
   * (same symbol, side and quantity), use the real average fill price on the lot or sale, and on the
   * pipeline trade, and remember the fill ids so the fill isn't offered again.
   */
  function fillPrices(trades: KiteTrade[]) {
    const g = new Map<string, { sym: string; side: "BUY" | "SELL"; q: number; v: number; tids: string[] }>();
    for (const t of trades) {
      const k = t.sym + "|" + t.side, x = g.get(k) || { sym: t.sym, side: t.side, q: 0, v: 0, tids: [] };
      x.q += t.qty; x.v += t.qty * t.price; x.tids.push(t.id); g.set(k, x);
    }
    const writes: Item[] = [], syms: string[] = [];
    const near = (a: number, b: number) => Math.abs(a - b) < 0.005;
    for (const x of g.values()) {
      if (x.tids.some((id) => seen.has(id))) continue;
      const price = +(x.v / x.q).toFixed(4);
      const rows = x.side === "BUY"
        ? all<Lot>(items, "lot").filter((l) => l.sym === x.sym && l.date === today() && !l.tids?.length)
        : ([...items.values()].filter((s) => s.type === "sell" && (s as { sym: string }).sym === x.sym && (s as { date: string }).date === today() && !(s as { tids?: string[] }).tids?.length) as unknown as { id: string; qty: number; price: number }[]);
      const total = rows.reduce((a, r) => a + ((r as { orig?: number }).orig || r.qty), 0);
      if (!rows.length || Math.abs(total - x.q) > 1e-6) continue;
      let changed = false;
      for (const r of rows) {
        if (!near(r.price, price)) changed = true;
        writes.push({ ...(r as unknown as Item), price, tids: x.tids, ref: "kite" } as unknown as Item);
      }
      const tr = all<Trade>(items, "clr").find((p) => p.sym === x.sym && (p.side === "Sell") === (x.side === "SELL") && tradeInfo(p).st === "Executed" && p.execDate === today());
      if (tr && (tr.price == null || !near(tr.price, price))) { writes.push({ ...tr, price }); changed = true; }
      if (changed) syms.push(x.sym);
    }
    return { writes, syms };
  }

  // A fill already entered by hand (same symbol, side and qty today, no Kite id) counts as on the desk.
  const handBuys = all<Lot>(items, "lot").filter((l) => l.date === today() && !l.tids?.length);
  const handSells = [...items.values()].filter((x) => x.type === "sell" && x.date === today() && !(x as { tids?: string[] }).tids?.length) as { sym: string; qty: number }[];
  const newTrades = (data?.trades || []).filter((t) => !seen.has(t.id)).filter((t) => {
    const pool = t.side === "BUY" ? handBuys.map((l) => ({ sym: l.sym, qty: l.orig || l.qty })) : handSells;
    const i = pool.findIndex((x) => x.sym === t.sym && Math.abs(x.qty - t.qty) < 1e-6);
    if (i < 0) return true;
    (t.side === "BUY" ? handBuys : handSells).splice(i, 1);
    return false;
  });

  const importTrades = async (list: KiteTrade[]) => {
    // Group fills by symbol and side, like an order, then apply buys before sells.
    const g = new Map<string, { sym: string; side: "BUY" | "SELL"; q: number; v: number; tids: string[] }>();
    for (const t of list) {
      const k = t.sym + "|" + t.side;
      const x = g.get(k) || { sym: t.sym, side: t.side, q: 0, v: 0, tids: [] };
      x.q += t.qty; x.v += t.qty * t.price; x.tids.push(t.id); g.set(k, x);
    }
    const work = new Map(items), writes: Item[] = []; let n = 0;
    const tmp = () => `kite${Date.now().toString(36)}${(n++).toString(36)}`;
    const pipeline = all<Trade>(items, "clr");
    for (const x of [...g.values()].sort((a) => (a.side === "BUY" ? -1 : 1))) {
      const price = +(x.v / x.q).toFixed(4);
      if (x.side === "BUY") {
        const l = { id: tmp(), type: "lot", sym: x.sym, kind: "Stock", qty: x.q, orig: x.q, price, date: today(), tids: x.tids, ref: "kite" } as Lot;
        work.set(l.id, l); writes.push(l);
        const i = all<Idea>(items, "idea").find((i) => i.sym === x.sym && i.status !== "Dropped" && i.status !== "Bought");
        if (i) writes.push({ ...i, status: "Bought" });
      } else {
        const f = fifoSell(work, { sym: x.sym, qty: x.q, price, date: today(), tids: x.tids, ref: "kite" });
        for (const w of f.writes) { if (!w.id) w.id = tmp(); work.set(w.id, w); writes.push(w); }
      }
      const open = pipeline.find((p) => p.sym === x.sym && (x.side === "SELL") === (p.side === "Sell") && ["Planned", "Pre-cleared", "Order entered"].includes(tradeInfo(p).st));
      if (open) writes.push({ ...open, status: "Executed", execDate: today(), qty: x.q, price });
    }
    const last = new Map(writes.map((w) => [w.id, w]));
    await put(...last.values());
    flash(`Added ${list.length} Kite fill${list.length === 1 ? "" : "s"} to your desk. Buys are dated today.`);
  };

  const appQty = new Map<string, number>();
  for (const l of openLots(items)) appQty.set(l.sym, (appQty.get(l.sym) || 0) + l.qty);
  const syms = data ? [...new Set([...data.holdings.map((h) => h.sym), ...appQty.keys()])] : [];

  const missing = data ? data.holdings.map((h) => ({ h, diff: h.qty - (appQty.get(h.sym) || 0) })).filter((x) => x.diff > 1e-6) : [];
  const addMissing = () => open(`Add ${missing.length} holding${missing.length > 1 ? "s" : ""} from Kite`, <FormSheet
    intro={<div className="mb-4 text-sm">
      <p className="mute mb-2">Kite doesn&apos;t share when you bought these, so they&apos;re added at Kite&apos;s average price with the date below, marked as approximate. For exact dates and tax (short vs long term), import your Console tradebook instead.</p>
      <div className="grid gap-1">{missing.map(({ h, diff }) => <div key={h.sym} className="flex justify-between"><b>{h.sym}</b><span className="text-mute">{diff} @ {inr(h.avg, 2)}</span></div>)}</div>
    </div>}
    fields={[{ k: "date", label: "Bought around (approx.)", type: "date", value: addD(today(), -400) }]}
    onSave={(v) => {
      const date = String(v.date || "");
      if (!date) return "Pick a date.";
      put(...missing.map(({ h, diff }, i) => ({ id: `kh${Date.now().toString(36)}${i}`, type: "lot", sym: h.sym, kind: "Stock", qty: diff, orig: diff, price: h.avg, date, dateApprox: true, ref: "kite-holdings" }) as Lot));
      flash(`Added ${missing.length} holding${missing.length === 1 ? "" : "s"} from Kite.`);
    }} />);

  return (
    <section className="relative mb-7 overflow-hidden rounded-3xl border border-line bg-panel p-4 shadow-card md:mb-10 md:p-5">
      <div className="pointer-events-none absolute -top-20 -right-20 size-56 rounded-full bg-[#387ed1]/15 blur-3xl" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-[#387ed1] text-white" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-6" fill="currentColor"><path d="M4 20 12 4l8 16h-4l-4-8-4 8z" /></svg>
          </span>
          <div>
            <p className="eyebrow">Zerodha Kite · read-only</p>
            <h2 className="text-xl">{st?.connected ? "Connected to Kite" : "Sync from Kite"}</h2>
          </div>
        </div>
        {st?.configured && (st.connected
          ? <div className="flex gap-2">
              <button className="btn btn-sm" onClick={async () => { if (demo) sessionStorage.removeItem("td-demo-kite"); else await fetch("/api/kite/logout", { method: "POST" }); setSt({ configured: true, connected: false }); setData(null); }}>Disconnect</button>
              <button className="btn btn-sm btn-pri" disabled={busy} onClick={sync}>{busy ? "Syncing…" : "Sync now"}</button>
            </div>
          : demo
            ? <button className="btn btn-sm btn-pri" onClick={() => { sessionStorage.setItem("td-demo-kite", "1"); setSt({ configured: true, connected: true }); flash("Demo: this is where Zerodha's own login page opens. You're now connected (read-only)."); }}>Log in to Kite →</button>
            : <a className="btn btn-sm btn-pri" href="/api/kite/login">Log in to Kite →</a>)}
      </div>
      {st && !st.configured && <p className="mute mt-3">Not set up yet. Add your Kite Connect app&apos;s API key and secret to Vercel as <code>KITE_API_KEY_{(name || "USERNAME").toUpperCase()}</code> and <code>KITE_API_SECRET_{(name || "USERNAME").toUpperCase()}</code>, then redeploy.</p>}
      {st?.configured && !st.connected && <p className="mute mt-3">Log in once a day (Kite ends every session at 6 AM). The app only reads your holdings, prices and today&apos;s fills. It can&apos;t place, change or cancel orders.</p>}
      {err && <p className="mt-3 rounded-xl bg-hotsoft px-3 py-2 text-sm font-semibold text-hot" role="alert">{err}</p>}
      {data && <div className="mt-4 grid gap-4 animate-rise">
        {newTrades.length > 0 && <div className="rounded-2xl border border-accent/40 bg-accentsoft/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>{newTrades.length} fill{newTrades.length > 1 ? "s" : ""} today not on your desk yet</b>
            <button className="btn btn-sm btn-pri" onClick={() => importTrades(newTrades)}>Add to desk</button>
          </div>
          <div className="mt-2 grid gap-1 text-sm">{newTrades.map((t) => <div key={t.id} className="flex items-center gap-2"><Tag tone={t.side === "BUY" ? "ok" : "hot"}>{t.side}</Tag><b>{t.sym}</b><span className="text-mute">{t.qty} @ {inr(t.price, 2)}</span></div>)}</div>
          <p className="mt-2 text-xs text-mute">Buys become lots dated today; sells are matched oldest first. Matching trades in your pipeline move to Executed.</p>
        </div>}
        {data.cash != null && <div className="flex items-center justify-between gap-3 rounded-2xl bg-panel2 px-4 py-3">
          <span className="text-sm text-mute">Idle cash in Zerodha<br /><span className="text-xs">Now used as your actual capital on Home</span></span>
          <b className="num text-xl">{inr(data.cash)}</b>
        </div>}
        <div>
          <p className="eyebrow mb-2">Kite vs your desk</p>
          <div className="grid gap-1.5">{syms.map((s) => {
            const h = data.holdings.find((x) => x.sym === s), kq = h?.qty || 0, aq = appQty.get(s) || 0, ok = Math.abs(kq - aq) < 1e-6;
            return (
              <div key={s} className="flex items-center gap-3 rounded-xl bg-panel2 px-3 py-2">
                <SymBadge sym={s} size="size-8" />
                <div className="min-w-0 flex-1"><b>{s}</b><p className="text-xs text-mute">Kite {kq}{h?.settling ? " (settling)" : ""} · desk {aq}{h ? ` · last ${inr(h.ltp, 2)}` : ""}</p></div>
                {h?.dayPct != null && <span className={cx("num text-sm", h.dayPct >= 0 ? "text-ok" : "text-hot")}>{h.dayPct >= 0 ? "+" : ""}{h.dayPct.toFixed(2)}%</span>}
                <Tag tone={ok ? "ok" : "warn"}>{ok ? "Matches" : "Differs"}</Tag>
              </div>
            );
          })}{!syms.length && <p className="mute">No holdings in Kite or on your desk yet.</p>}</div>
          {missing.length > 0 && <button className="btn btn-sm btn-pri mt-3" onClick={addMissing}>Add {missing.length} missing holding{missing.length > 1 ? "s" : ""} to desk</button>}
          {syms.some((s) => Math.abs((data.holdings.find((x) => x.sym === s)?.qty || 0) - (appQty.get(s) || 0)) > 1e-6) &&
            <p className="mt-2 text-xs text-mute">A difference usually means an older trade isn&apos;t on your desk. Import that period&apos;s tradebook from Console so lock dates stay right; Kite only shares today&apos;s fills.</p>}
        </div>
      </div>}
    </section>
  );
}
