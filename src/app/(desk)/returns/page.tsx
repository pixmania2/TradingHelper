"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDesk } from "@/lib/store";
import { cfg } from "@/lib/domain";
import { fd, inr, pct, today } from "@/lib/format";
import { NIFTY, performance, pieces, type Series } from "@/lib/returns";
import { fyList, fyOf, incomeTax, lotTaxes, marginalRate, RATES, realised, REGIMES, taxCsv, taxFor, taxProfile } from "@/lib/tax";
import { demoHistory } from "@/lib/demo";
import { PerfChart } from "@/components/chart";
import { cx, Empty, Section, SymBadge, Tag } from "@/components/ui";

const Tile = ({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "ok" | "hot" | "" }) => (
  <div className="rounded-2xl bg-panel2 px-3.5 py-3">
    <span className="block text-[12px] text-mute">{label}</span>
    <span className={cx("num block text-[22px] leading-tight md:text-[26px]", tone === "ok" && "text-ok", tone === "hot" && "text-hot")}>{value}</span>
    {sub && <span className="block text-[12px] text-mute">{sub}</span>}
  </div>
);
const tone = (v: number | null | undefined) => (v == null ? "" : v >= 0 ? "ok" : "hot");
const signed = (v: number) => (v >= 0 ? "+" : "−") + inr(Math.abs(v));

function useHistory(syms: string[], from: string | null) {
  const { demo, items } = useDesk();
  const [state, setState] = useState<{ series: Series | null; missing: string[]; err: string; loading: boolean }>({ series: null, missing: [], err: "", loading: true });
  const key = `${syms.join(",")}|${from}|${today()}`;
  useEffect(() => {
    if (!from) { setState({ series: null, missing: [], err: "", loading: false }); return; }
    if (demo) { setState({ series: demoHistory([...items.values()], from), missing: [], err: "", loading: false }); return; }
    const cacheKey = "td-hist:" + key;
    try { const c = sessionStorage.getItem(cacheKey); if (c) { const j = JSON.parse(c); setState({ series: j.series, missing: j.missing, err: "", loading: false }); return; } } catch {}
    let live = true;
    setState((s) => ({ ...s, loading: true, err: "" }));
    fetch(`/api/market/history?syms=${encodeURIComponent(syms.join(","))}&from=${from}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || "Could not load prices."); return j; })
      .then((j) => { if (!live) return; try { sessionStorage.setItem(cacheKey, JSON.stringify(j)); } catch {} setState({ series: j.series, missing: j.missing || [], err: "", loading: false }); })
      .catch((e) => live && setState({ series: null, missing: [], err: String(e.message || e), loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, demo]);
  return state;
}

export default function Returns() {
  const { items, demo } = useDesk();
  const P = useMemo(() => pieces(items), [items]);
  const syms = useMemo(() => [...new Set(P.map((p) => p.sym))].sort(), [P]);
  const hist = useHistory(syms, P[0]?.buyDate || null);
  const perf = useMemo(() => (hist.series ? performance(items, hist.series) : null), [items, hist.series]);
  const missing = [...new Set([...(perf?.missing || []), ...hist.missing.filter((s) => s !== NIFTY)])];

  const c = cfg(items), profile = taxProfile(c), it = incomeTax(profile), slab = marginalRate(profile);
  const tax = useMemo(() => lotTaxes(items), [items]);
  const fys = useMemo(() => fyList(items), [items]);
  const [fyLabel, setFy] = useState(fyOf(today()).label);
  const fy = fys.find((f) => f.label === fyLabel) || fys[0];
  const fyGains = realised(items).filter((g) => g.date >= fy.start && g.date <= fy.end);
  const fySum = taxFor(fyGains, profile);
  const download = () => {
    const blob = new Blob([taxCsv(items, fy)], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `capital-gains-${fy.label.replace(/\s/g, "-")}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const ahead = perf ? perf.value - perf.nifty : 0;

  return <>
    <Section eyebrow={perf?.start ? `Since your first buy on ${fd(perf.start)}` : "Performance"} title="Returns vs Nifty 50">
      {!P.length ? <Empty icon="📈">No buys yet. Once you own something, this shows how it is doing against the same money put in the Nifty 50 on the same days.</Empty>
        : <div className="panel">
          {hist.loading && <div className="grid gap-3"><div className="skeleton h-20 rounded-2xl" /><div className="skeleton h-56 rounded-2xl" /></div>}
          {hist.err && <p className="rounded-2xl bg-hotsoft px-4 py-3 text-sm text-hot">Couldn&apos;t load daily prices right now ({hist.err}). Try again later.</p>}
          {perf && <>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <Tile label="Worth now" value={inr(perf.value)} sub={`${inr(perf.invested)} put in`} />
              <Tile label="Your gain" value={signed(perf.gain)} sub={pct(perf.gain / perf.invested * 100)} tone={tone(perf.gain)} />
              <Tile label="Same money in Nifty 50" value={signed(perf.niftyGain)} sub={pct(perf.niftyGain / perf.invested * 100)} tone={tone(perf.niftyGain)} />
              <Tile label={ahead >= 0 ? "Ahead of the Nifty by" : "Behind the Nifty by"} value={inr(Math.abs(ahead))} sub={perf.xirr != null ? `XIRR ${pct(perf.xirr)} vs ${pct(perf.niftyXirr)}` : "Yearly XIRR shows after 3 months"} tone={tone(ahead)} />
            </div>
            <div className="mt-5"><PerfChart points={perf.points} note={demo ? "Sample prices (demo)" : undefined} /></div>
            <p className="mute mt-3 text-[13px]">Each buy&apos;s cost is put in the Nifty 50 on the same day and taken out on the day you sold, so both lines use exactly the same money. Daily closing prices{demo ? " (made up in the demo)" : ""}; today uses your last synced or entered price. XIRR is your yearly return, allowing for when money went in.{missing.length ? ` No price history for ${missing.join(", ")}, so they are counted at cost.` : ""}</p>
          </>}
        </div>}
    </Section>

    <Section eyebrow={`${tax.fy.label} · estimates`} title="Tax if you sell">
      <div className="panel">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Tile label="Booked this year: short-term" value={signed(tax.gains.filter((g) => !g.long).reduce((a, g) => a + g.gain, 0))} sub={`taxed ${RATES.stcg * 100}%`} />
          <Tile label="Booked this year: long-term" value={signed(tax.gains.filter((g) => g.long).reduce((a, g) => a + g.gain, 0))} sub={`${RATES.ltcg * 100}% above ₹1.25 lakh`} />
          <Tile label="Tax-free allowance left" value={inr(tax.base.allowanceLeft)} sub="for long-term gains" />
          <Tile label="Estimated tax so far" value={inr(tax.base.tax)} sub={tax.base.overRebate ? "gains pushed income past ₹12 lakh, so the 87A rebate is lost" : it ? "extra over tax on income, incl. cess" : "incl. 4% cess"} tone={tax.base.overRebate ? "hot" : undefined} />
        </div>
        {tax.rows.length ? <div className="mt-5">
          {tax.rows.map((r) => (
            <div key={r.lot.id} className="border-b border-line py-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><SymBadge sym={r.lot.sym} size="size-8" /><b>{r.lot.sym}</b><span className="mute">{r.lot.qty} @ {r.lot.price.toFixed(2)} · {fd(r.lot.date)}</span></div>
                {r.gain != null && <span className={cx("num", r.gain >= 0 ? "text-ok" : "text-hot")}>{signed(r.gain)}</span>}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                {r.long ? <Tag tone="ok">Long-term</Tag> : <Tag>Short-term · long-term from {fd(r.ltDate)}</Tag>}
                {c.holdDays > 0 && !r.sellable && <Tag tone="hot">Locked till {fd(r.sellableOn)}</Tag>}
                {r.taxNow == null ? <span className="mute">Enter or sync a price to estimate</span>
                  : r.gain! < 0 ? <span className="mute">{-r.taxNow >= 1 ? <>Selling books a loss that cuts this year&apos;s tax by about {inr(-r.taxNow)}</> : <>Selling books a {inr(-r.gain!)} loss: no gains to set it against this year, so it carries forward up to 8 years (file your ITR on time)</>}</span>
                  : <span>Tax if sold today <b className="num">{inr(r.taxNow)}</b>{r.taxNow < 1 && r.gain! > 0 && <span className="mute"> · covered by {r.long ? "the ₹1.25 lakh allowance" : "losses booked this year"}</span>}</span>}
                {r.saving != null && r.saving > 1 && <span className="font-semibold text-ok">Wait {r.daysToLong} days to save about {inr(r.saving)}</span>}
              </div>
            </div>
          ))}
        </div> : <div className="mt-4"><Empty icon="₹">No open holdings.</Empty></div>}
        <p className="mute mt-3 text-[13px]">Listed shares and ETFs held over 12 months are long-term: {RATES.ltcg * 100}% above ₹1.25 lakh of gains a year. Within 12 months: {RATES.stcg * 100}%. Bonds sold within 12 months are taxed at your slab ({it ? <>{REGIMES[it.regime].label.toLowerCase()}, {Math.round(slab * 100)}% from your compensation{it.rebateRoom > 0 && it.regime === "new" ? ", tax-free while total income stays under ₹12 lakh" : ""}</> : <>{Math.round(slab * 100)}%: add your compensation to work it out</>}, change in <Link className="underline" href="/profile">Profile and settings</Link>). Losses are set off the way the law allows. Leaves out surcharge, STT and charges, so use Zerodha Console&apos;s tax P&amp;L when filing.</p>
      </div>
    </Section>

    <Section eyebrow="For your ITR" title="Year summary" action={<div className="flex items-center gap-2">
      <select className="w-auto py-1.5" value={fy.label} onChange={(e) => setFy(e.target.value)} aria-label="Financial year">{fys.map((f) => <option key={f.label}>{f.label}</option>)}</select>
      <button className="btn btn-sm" onClick={download} disabled={!fyGains.length}>Download CSV</button></div>}>
      <div className="panel">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Tile label="Short-term, after set-off" value={inr(fySum.stEq + fySum.stBond)} />
          <Tile label="Long-term, after set-off" value={inr(fySum.ltEq + fySum.ltBond)} sub={`₹1.25 lakh allowance used: ${inr(fySum.allowanceUsed)}`} />
          <Tile label="Estimated tax" value={inr(fySum.tax)} sub="incl. 4% cess" />
          <Tile label="Loss to carry forward" value={inr(fySum.lossCarried)} sub={fySum.lossCarried ? "file your ITR on time to keep it" : "none"} />
        </div>
        {fyGains.length ? <div className="mt-4"><table className="w-full text-sm tabular-nums">
          <thead className="text-left text-mute"><tr><th className="py-2">Stock</th><th>Bought</th><th>Sold</th><th className="text-right">Gain</th></tr></thead>
          <tbody>{fyGains.map((g, i) => <tr key={i} className="border-t border-line align-top"><td className="py-2"><b>{g.sym}</b><span className="block text-[12px] text-mute">{g.qty} · {g.long ? "long" : "short"}-term</span></td><td className="py-2">{fd(g.buyDate)}<span className="block text-[12px] text-mute">@ {g.buyPrice.toFixed(2)}</span></td><td className="py-2">{fd(g.date)}<span className="block text-[12px] text-mute">@ {g.price.toFixed(2)}</span></td><td className={cx("py-2 text-right", g.gain >= 0 ? "text-ok" : "text-hot")}>{signed(g.gain)}</td></tr>)}</tbody>
        </table></div> : <p className="mute mt-4">No sales in {fy.label}.</p>}
        <p className="mute mt-3 text-[13px]">The CSV lists each sale with dates, prices and term, ready for the capital gains schedule. Check it against Zerodha Console&apos;s tax P&amp;L before you file.</p>
      </div>
    </Section>
  </>;
}
