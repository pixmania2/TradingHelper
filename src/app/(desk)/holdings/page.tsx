"use client";
import { useDesk } from "@/lib/store";
import { all, cfg, eligibleQty, lotInfo, openLots, px } from "@/lib/domain";
import { diff, fd, inr, num, pct, today } from "@/lib/format";
import type { Sell } from "@/lib/types";
import { useActions } from "@/components/actions";
import { Suspense } from "react";
import { KitePanel } from "@/components/kite";
import { cx, Empty, Section, SymBadge, Tag } from "@/components/ui";

const Stat = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) =>
  <div className={cx("rounded-xl bg-panel2 px-3 py-2", className)}><span className="block text-[11px] text-mute">{label}</span><span className="num text-[17px]">{children}</span></div>;

export default function Holdings() {
  const { items, put, del } = useDesk();
  const act = useActions();
  const c = cfg(items), lots = openLots(items), t = today();
  const syms = [...new Set(lots.map((l) => l.sym))];
  const rows = syms.map((s) => {
    const L = lots.filter((l) => l.sym === s), q = L.reduce((a, l) => a + l.qty, 0), cost = L.reduce((a, l) => a + l.qty * l.price, 0), p = px(items, s);
    return { s, q, avg: cost / q, cost, p, val: p ? q * p : null, e: eligibleQty(items, s, t) };
  });
  const sells = all<Sell>(items, "sell").sort((a, b) => (a.date < b.date ? 1 : -1));
  const setPx = (s: string, v: string) => { const n = num(v); if (n) put({ id: "px_" + s, type: "px", sym: s, ltp: n, at: t }); else if (items.get("px_" + s)) del("px_" + s); };
  return <>
    <Suspense><KitePanel /></Suspense>
    <Section eyebrow={`${rows.length} stocks · ${inr(rows.reduce((a, r) => a + r.cost, 0))} invested`} title="Holdings" action={<div className="flex gap-2"><button className="btn btn-sm" onClick={act.importDialog}>Import</button><button className="btn btn-sm btn-pri" onClick={() => act.lot()}>Record a buy</button></div>}>
      {rows.length ? <div className="stagger grid gap-4 md:grid-cols-2">{rows.map((r) => {
        const pl = r.val != null ? r.val - r.cost : null;
        return (
          <div key={r.s} className="panel transition-transform md:hover:-translate-y-0.5">
            <div className="flex items-center gap-3">
              <SymBadge sym={r.s} size="size-11" />
              <div className="min-w-0 flex-1"><h3 className="text-xl">{r.s}</h3><p className={cx("num text-sm", pl == null ? "text-mute" : pl >= 0 ? "text-ok" : "text-hot")}>{pl != null ? `${pl >= 0 ? "▲" : "▼"} ${inr(Math.abs(pl))} · ${pct(pl / r.cost * 100)}` : "Enter last price for P&L"}</p></div>
              <div className="flex flex-col items-end gap-1">{r.e.ok > 0 && <Tag tone="ok">{r.e.ok} can sell</Tag>}{r.e.lock > 0 && <Tag tone="hot">{r.e.lock} locked till {fd(r.e.next)}</Tag>}</div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Qty">{r.q}</Stat>
              <Stat label="Avg ₹">{r.avg.toFixed(2)}</Stat>
              <label className="block rounded-xl bg-panel2 px-3 py-1.5"><span className="block text-[11px] text-mute">Last ₹</span>
                <input key={String(r.p)} className="border-0 bg-transparent p-0 font-display text-[17px] font-bold tabular-nums shadow-none focus:shadow-none" inputMode="decimal" defaultValue={r.p ?? ""} placeholder="enter"
                  aria-label={`Last price for ${r.s}`} onBlur={(e) => { if (e.target.value !== String(r.p ?? "")) setPx(r.s, e.target.value); }} /></label>
              <Stat label="Value">{r.val != null ? inr(r.val) : "–"}</Stat>
            </div>
            {r.e.ok > 0 && <button className="btn btn-sm mt-4" onClick={() => act.startSale(r.s)}>Start sale →</button>}
          </div>
        );
      })}</div> : <Empty icon="📈">No holdings yet. Import your equity tradebook from Zerodha Console (Reports, then Tradebook) or record a buy by hand.</Empty>}
    </Section>
    {lots.length > 0 && <Section eyebrow="Each buy is its own lot" title="Lots and lock dates">
      <div className="panel">
        {lots.map((l) => {
          const i = lotInfo(items, l);
          return (
            <div key={l.id} className="border-b border-line py-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><SymBadge sym={l.sym} size="size-8" /><b>{l.sym}</b>{l.kind && l.kind !== "Stock" && <> <Tag>{l.kind}</Tag></>}{l.dateApprox && <> <Tag tone="warn">date approx.</Tag></>} <span className="mute">{l.qty} @ {l.price.toFixed(2)} · {fd(l.date)}</span></div>
                <div className="flex gap-2"><button className="btn btn-sm" onClick={() => act.lot(l)}>Edit</button><button className="btn btn-sm" onClick={() => act.remove(l)}>Delete</button></div>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2 text-sm">
                {c.holdDays > 0 && (i.ok ? <Tag tone="ok">Sell-eligible since {fd(i.el)}</Tag> : <Tag tone="hot">Locked till {fd(i.el)} · {i.left}d</Tag>)}
                {i.ltcg ? <Tag tone="ok">Long-term</Tag> : <span className="mute">Long-term from {fd(i.lt)}</span>}
              </div>
            </div>
          );
        })}
        <p className="mute mt-2">{c.holdDays > 0 ? `Lock = trade date + ${c.holdDays} calendar days (change in Setup). ` : ""} Sold within 12 months: short-term gains, taxed at 20%. After 12 months: long-term, 12.5% above ₹1.25 lakh a year. Check current rules before filing.</p>
      </div>
    </Section>}
    {sells.length > 0 && <Section eyebrow="Realised" title="Closed trades">
      <div className="panel">{sells.map((s) => {
        const pl = (s.price - s.buyPrice) * s.qty, r = (s.price / s.buyPrice - 1) * 100, n = s.niftyBuy && s.niftySell ? (s.niftySell / s.niftyBuy - 1) * 100 : null, h = diff(s.buyDate, s.date);
        return (
          <div key={s.id} className="border-b border-line py-3 last:border-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2"><SymBadge sym={s.sym} size="size-8" /><b>{s.sym}</b> <span className="mute">{s.qty} · {s.buyPrice.toFixed(2)} → {s.price.toFixed(2)}</span></div>
              <span className={cx("font-semibold tabular-nums", pl >= 0 ? "text-ok" : "text-hot")}>{inr(pl)} {pct(r)}</span>
            </div>
            <div className="mute mt-1 flex flex-wrap items-center justify-between gap-2">
              <span>{fd(s.buyDate)} → {fd(s.date)} · {h} days · {h > 365 ? "LTCG" : "STCG"} · vs Nifty {n != null ? <span className={r - n >= 0 ? "text-ok" : "text-hot"}>{pct(r - n)}</span> : "n/a"}</span>
              <button className="btn btn-sm" onClick={() => act.remove(s)}>Delete</button>
            </div>
          </div>
        );
      })}</div>
    </Section>}
  </>;
}
