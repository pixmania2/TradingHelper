"use client";
import { useDesk } from "@/lib/store";
import { all, cfg, eligibleQty, lotInfo, openLots, px } from "@/lib/domain";
import { diff, fd, fds, inr, num, pct, today } from "@/lib/format";
import type { Price, Sell } from "@/lib/types";
import { useActions } from "@/components/actions";
import { Suspense, useState } from "react";
import { KitePanel } from "@/components/kite";
import { StatementPanel } from "@/components/statement";
import { HealthCard } from "@/components/health";
import { cx, Empty, Section, SymBadge, Tag } from "@/components/ui";

const Stat = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) =>
  <div className={cx("rounded-xl bg-panel2 px-3 py-2", className)}><span className="block text-[11px] text-mute">{label}</span><span className="num text-[17px]">{children}</span></div>;

type Sort = "value" | "pl" | "name";
const signed = (v: number) => (v >= 0 ? "+" : "−") + inr(Math.abs(v));
const toneOf = (v: number | null | undefined) => (v == null ? "text-mute" : v >= 0 ? "text-ok" : "text-hot");

export default function Holdings() {
  const { items, put, del } = useDesk();
  const act = useActions();
  const [sort, setSort] = useState<Sort>("value");
  const c = cfg(items), lots = openLots(items), t = today();
  const syms = [...new Set(lots.map((l) => l.sym))];
  const rows = syms.map((s) => {
    const L = lots.filter((l) => l.sym === s), q = L.reduce((a, l) => a + l.qty, 0), cost = L.reduce((a, l) => a + l.qty * l.price, 0), p = px(items, s);
    const pr = items.get("px_" + s) as Price | undefined, prev = pr?.prev ?? null;
    const first = L.reduce((a, l) => (l.date < a ? l.date : a), L[0].date), last = L.reduce((a, l) => (l.date > a ? l.date : a), L[0].date);
    const val = p ? q * p : null;
    return { s, q, avg: cost / q, cost, p, val, pl: val != null ? val - cost : null, day: p && prev ? (p - prev) * q : null, dayPct: p && prev ? (p / prev - 1) * 100 : null,
      first, last, buys: L.length, approx: L.some((l) => l.dateApprox), e: eligibleQty(items, s, t), at: pr?.at || null };
  });
  const invested = rows.reduce((a, r) => a + r.cost, 0);
  const value = rows.reduce((a, r) => a + (r.val ?? r.cost), 0);
  const pl = value - invested, unpriced = rows.filter((r) => r.val == null).length;
  const dayRows = rows.filter((r) => r.day != null), day = dayRows.reduce((a, r) => a + r.day!, 0);
  const dayBase = dayRows.reduce((a, r) => a + (r.val! - r.day!), 0);
  const sells = all<Sell>(items, "sell").sort((a, b) => (a.date < b.date ? 1 : -1));
  const realised = sells.reduce((a, x) => a + (x.price - x.buyPrice) * x.qty, 0);
  const freeVal = rows.reduce((a, r) => a + r.e.ok * (r.p ?? r.avg), 0);
  const firstBuy = lots.reduce<string | null>((a, l) => (!a || l.date < a ? l.date : a), null);
  const weight = (r: (typeof rows)[number]) => ((r.val ?? r.cost) / (value || 1)) * 100;
  const sorted = [...rows].sort((a, b) => sort === "name" ? a.s.localeCompare(b.s) : sort === "pl" ? ((b.pl ?? -1e18) / b.cost) - ((a.pl ?? -1e18) / a.cost) : (b.val ?? b.cost) - (a.val ?? a.cost));
  const byWeight = [...rows].sort((a, b) => weight(b) - weight(a));
  const top = byWeight.slice(0, 7), rest = byWeight.slice(7), restW = rest.reduce((a, r) => a + weight(r), 0);
  const hue = (sym: string) => `var(--s${top.findIndex((r) => r.s === sym) + 1})`;
  const setPx = (s: string, v: string) => { const n = num(v); if (n) put({ id: "px_" + s, type: "px", sym: s, ltp: n, at: t }); else if (items.get("px_" + s)) del("px_" + s); };
  return <>
    <Section eyebrow={firstBuy ? `Investing since ${fd(firstBuy)}` : "Your portfolio"} title="Holdings" action={<div className="flex gap-2"><button className="btn btn-sm" onClick={act.importDialog}>Import</button><button className="btn btn-sm btn-pri" onClick={() => act.lot()}>Record a buy</button></div>}>
      {rows.length ? <div className="panel">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div><span className="block text-[13px] text-mute">Current value</span><span className="num block text-[34px] leading-tight md:text-[42px]">{inr(value)}</span></div>
          <div className="text-right"><span className={cx("num block text-xl", toneOf(pl))}>{signed(pl)}</span><span className={cx("text-sm font-semibold", toneOf(pl))}>{pct(invested ? pl / invested * 100 : null)} overall</span></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat label="Invested">{inr(invested)}</Stat>
          <Stat label="Today" className={dayRows.length ? toneOf(day) : ""}>{dayRows.length ? <>{signed(day)} <small className="text-[12px]">{pct(dayBase ? day / dayBase * 100 : null)}</small></> : <small className="text-[13px] font-normal text-mute">{c.broker === "statement" ? "Upload a statement" : "Sync Kite to see"}</small>}</Stat>
          <Stat label="Booked P&L (sold)" className={sells.length ? toneOf(realised) : ""}>{sells.length ? signed(realised) : "–"}</Stat>
          {c.holdDays > 0 ? <Stat label="Free to sell now">{inr(freeVal)}</Stat> : <Stat label="Stocks">{rows.length}</Stat>}
        </div>
        <div className="mt-5">
          <div className="mb-2 flex items-baseline justify-between"><span className="text-[13px] font-semibold text-mute">Allocation</span><span className="text-[12px] text-mute">by current value</span></div>
          <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Allocation by stock">
            {top.map((r) => <i key={r.s} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${weight(r)}%`, background: hue(r.s) }} title={`${r.s} ${weight(r).toFixed(1)}%`} />)}
            {restW > 0 && <i className="h-full rounded-r-full bg-line" style={{ width: `${restW}%` }} title={`Others ${restW.toFixed(1)}%`} />}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
            {top.map((r) => <span key={r.s} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: hue(r.s) }} /><b>{r.s}</b><span className="text-mute tabular-nums">{weight(r).toFixed(1)}%</span></span>)}
            {restW > 0 && <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-line" /><b>{rest.length} others</b><span className="text-mute tabular-nums">{restW.toFixed(1)}%</span></span>}
          </div>
        </div>
        {unpriced > 0 && <p className="mute mt-3 text-[13px]">{unpriced} {unpriced === 1 ? "stock has" : "stocks have"} no price yet, so {unpriced === 1 ? "it is" : "they are"} counted at cost. Sync Kite or type the last price below.</p>}
      </div> : <Empty icon="📈">No holdings yet. Import your equity tradebook from Zerodha Console (Reports, then Tradebook) or record a buy by hand.</Empty>}
    </Section>
    {rows.length > 0 && <HealthCard />}
    {c.broker === "statement" ? <StatementPanel /> : <Suspense><KitePanel /></Suspense>}
    {rows.length > 0 && <Section eyebrow={`${rows.length} stocks`} title="By stock" action={<div className="flex gap-1 rounded-full bg-panel2 p-1 text-[13px] font-semibold" role="radiogroup" aria-label="Sort">
      {([["value", "Value"], ["pl", "P&L %"], ["name", "A–Z"]] as const).map(([k, l]) => <button key={k} role="radio" aria-checked={sort === k} onClick={() => setSort(k)} className={cx("rounded-full px-3 py-1.5 transition-colors", sort === k ? "bg-panel text-ink shadow-card" : "text-mute")}>{l}</button>)}
    </div>}>
      <div className="stagger grid gap-4 md:grid-cols-2">{sorted.map((r) => (
        <div key={r.s} className="panel transition-transform md:hover:-translate-y-0.5">
          <div className="flex items-center gap-3">
            <SymBadge sym={r.s} size="size-11" />
            <div className="min-w-0 flex-1">
              <h3 className="text-xl">{r.s}</h3>
              <p className="text-[13px] text-mute">{r.buys > 1 ? `First bought ${fd(r.first)} · ${r.buys} buys, last ${fd(r.last)}` : `Bought ${fd(r.first)}`}{r.approx ? " (approx.)" : ""} · held {diff(r.first, t)}d</p>
            </div>
            <div className="text-right"><span className="num block text-lg">{r.val != null ? inr(r.val) : "–"}</span><span className="text-[12px] text-mute">{weight(r).toFixed(1)}% of portfolio</span></div>
          </div>
          <div className={cx("mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5", r.pl == null ? "bg-panel2" : r.pl >= 0 ? "bg-okbg" : "bg-hotsoft")}>
            <span className={cx("num text-lg", toneOf(r.pl))}>{r.pl != null ? `${signed(r.pl)} · ${pct(r.pl / r.cost * 100)}` : "Enter last price for P&L"}</span>
            {r.day != null && <span className={cx("text-[13px] font-semibold", toneOf(r.day))}>Today {signed(r.day)} ({pct(r.dayPct)})</span>}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Qty">{r.q}</Stat>
            <Stat label="Avg ₹">{r.avg.toFixed(2)}</Stat>
            <label className="block rounded-xl bg-panel2 px-3 py-1.5"><span className="block text-[11px] text-mute">Last ₹{r.at && r.at !== t ? ` · ${fds(r.at)}` : ""}</span>
              <input key={String(r.p)} className="border-0 bg-transparent p-0 font-display text-[17px] font-bold tabular-nums shadow-none focus:shadow-none" inputMode="decimal" defaultValue={r.p ?? ""} placeholder="enter"
                aria-label={`Last price for ${r.s}`} onBlur={(e) => { if (e.target.value !== String(r.p ?? "")) setPx(r.s, e.target.value); }} /></label>
            <Stat label="Invested">{inr(r.cost)}</Stat>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {r.e.ok > 0 && <Tag tone="ok">{r.e.ok} can sell</Tag>}{r.e.lock > 0 && <Tag tone="hot">{r.e.lock} locked till {fd(r.e.next)}</Tag>}
            {r.e.ok > 0 && <button className="btn btn-sm ml-auto" onClick={() => act.startSale(r.s)}>Start sale →</button>}
          </div>
        </div>
      ))}</div>
    </Section>}
    {lots.length > 0 && <Section eyebrow="Tax is worked out buy by buy" title="Lots and lock dates">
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
        <p className="mute mt-2">{c.holdDays > 0 ? `Lock = latest buy of that stock + ${c.holdDays} calendar days, for all its shares: buying more restarts it (change the days in Profile and settings). ` : ""} Sold within 12 months: short-term gains, taxed at 20%. After 12 months: long-term, 12.5% above ₹1.25 lakh a year. Check current rules before filing.</p>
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
