"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useDesk } from "@/lib/store";
import { cfg } from "@/lib/domain";
import { fd, inr } from "@/lib/format";
import { checks, holdings, sectorRows, stress } from "@/lib/health";
import { NIFTY_AS_OF, UNKNOWN } from "@/lib/sectors";
import { headline, ToneBadge, useFacts } from "@/components/health";
import { cx, Empty, Section } from "@/components/ui";

const FALLS = [{ fall: 10, label: "10%", note: "A usual dip" }, { fall: 20, label: "20%", note: "A bear market" }, { fall: 38, label: "38%", note: "Like early 2020" }, { fall: 60, label: "60%", note: "Like 2008" }];

export default function Health() {
  const { items, demo } = useDesk();
  const { facts, loading, failed } = useFacts();
  const [fall, setFall] = useState(20);
  const rows = useMemo(() => holdings(items, facts), [items, facts]);
  const list = useMemo(() => checks(items, rows), [items, rows]);
  const sectors = useMemo(() => sectorRows(rows), [rows]);
  const s = useMemo(() => stress(rows, fall), [rows, fall]);
  const hold = cfg(items).holdDays;

  if (!rows.length) return <Section eyebrow="Your portfolio" title="Health check"><Empty icon="🩺">Nothing to check yet. Once you own something, this shows how your money is spread and what a market fall would do. <Link className="underline" href="/holdings">Go to Holdings</Link></Empty></Section>;
  if (loading) return <div className="grid gap-4" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-3xl" />)}</div>;

  const scale = Math.max(...sectors.map((r) => Math.max(r.weight, r.nifty ?? 0)), 1);
  const hasNifty = rows.some((r) => r.kind === "nifty"), unpriced = rows.filter((r) => !r.priced).length;
  const unknown = sectors.find((r) => r.sector === UNKNOWN);
  const maxLoss = Math.max(...s.parts.map((p) => p.loss), 1), shown = s.parts.filter((p) => p.loss > 0).slice(0, 6);
  return <>
    <Section eyebrow={`Health check · ${rows.length} ${rows.length === 1 ? "holding" : "holdings"} · ${inr(s.value)}`} title={headline(list)} action={<Link className="btn btn-sm" href="/holdings">← Holdings</Link>}>
      <div className="panel">
        {failed && <p className="mb-3 rounded-2xl bg-warnbg px-4 py-3 text-sm text-warn">Couldn&apos;t load market data right now. Some sectors may be missing, and the market-fall test treats every stock as moving with the Nifty.</p>}
        {list.map((c) => (
          <div key={c.id} className="flex gap-3 border-b border-line py-3.5 first:pt-0 last:border-0 last:pb-0">
            <ToneBadge tone={c.tone} />
            <div><h3 className="text-[17px] leading-snug">{c.title}</h3><p className="mt-0.5 text-sm leading-relaxed text-mute">{c.detail}</p></div>
          </div>
        ))}
        {unpriced > 0 && <p className="mute mt-3 text-[13px]">{unpriced} {unpriced === 1 ? "holding has" : "holdings have"} no price yet and {unpriced === 1 ? "is" : "are"} counted at cost.</p>}
      </div>
    </Section>

    <Section eyebrow="If the market falls" title="What would you lose?">
      <div className="panel">
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-panel2 p-1" role="radiogroup" aria-label="How far the Nifty 50 falls">
          {FALLS.map((f) => <button key={f.fall} role="radio" aria-checked={fall === f.fall} onClick={() => setFall(f.fall)}
            className={cx("min-h-[52px] rounded-xl px-1 py-1.5 transition-colors", fall === f.fall ? "bg-panel text-ink shadow-card" : "text-mute")}>
            <span className="num block text-[17px] leading-tight">−{f.label}</span><span className="block text-[11px] leading-tight">{f.note}</span></button>)}
        </div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
          <div><span className="block text-[13px] text-mute">You would lose about</span><span className="num block text-[34px] leading-tight text-hot md:text-[42px]">{inr(s.loss)}</span></div>
          <div className="sm:text-right"><span className="num block text-xl">{s.pct.toFixed(0)}% of the portfolio</span><span className="text-sm text-mute">{inr(s.value)} becomes {inr(s.after)}</span></div>
        </div>
        <p className="mt-3 text-sm leading-relaxed">{Math.abs(s.pct - fall) < fall * 0.05 ? "That is about the same as the Nifty 50." : s.pct > fall ? "That is more than the Nifty 50, because your stocks tend to swing harder than the market." : "That is less than the Nifty 50, because your holdings tend to swing less than the market."}
          {hold > 0 && s.locked > 0 && <> <b>{inr(s.locked)} is still in the {hold}-day lock</b>, so you could not sell that part during the fall.</>}</p>
        {shown.length > 0 && <div className="mt-5">
          <p className="mb-2 text-[13px] font-semibold text-mute">Where the loss would come from</p>
          <div className="grid gap-2.5">{shown.map((p) => (
            <div key={p.sym} title={`${p.sym}: ${p.weight.toFixed(1)}% of the portfolio, moves about ${p.beta.toFixed(1)}% when the Nifty moves 1%`}>
              <div className="flex items-baseline justify-between gap-3 text-sm"><b>{p.sym}</b><span className="num">{inr(p.loss)}</span></div>
              <div className="mt-1 h-2"><i className="block h-full rounded-r bg-hot transition-[width] duration-300" style={{ width: `${(p.loss / maxLoss) * 100}%` }} /></div>
            </div>
          ))}</div>
          {s.parts.length > shown.length && <details className="mt-3 text-[13px]"><summary className="cursor-pointer text-mute">Show every holding</summary>
            <div className="mt-2 max-h-80 overflow-auto rounded-xl border border-line"><table className="w-full text-right tabular-nums">
              <thead className="sticky top-0 bg-panel2 text-mute"><tr><th className="p-2 text-left">Holding</th><th className="p-2">Weight</th><th className="p-2">Per 1% Nifty</th><th className="p-2">Loss</th></tr></thead>
              <tbody>{s.parts.map((p) => <tr key={p.sym} className="border-t border-line"><td className="p-2 text-left font-semibold">{p.sym}</td><td className="p-2">{p.weight.toFixed(1)}%</td><td className="p-2">{p.beta.toFixed(1)}%{p.betaKnown ? "" : "*"}</td><td className="p-2">{inr(p.loss)}</td></tr>)}</tbody>
            </table></div></details>}
        </div>}
        <p className="mute mt-4 text-[13px]">An estimate, not a forecast. It uses how much each holding moved with the Nifty 50 over the last two years{demo ? " (made up in the demo)" : ""}; in a real crash many shares fall further than that. Cash is not counted. The Nifty fell 38% from January to March 2020 and 60% in 2008.{s.guessed.length > 0 && ` Too little price history for ${s.guessed.slice(0, 5).join(", ")}${s.guessed.length > 5 ? ` and ${s.guessed.length - 5} more` : ""}, so ${s.guessed.length === 1 ? "it uses" : "they use"} a typical figure (*).`}</p>
      </div>
    </Section>

    <Section eyebrow="Against the Nifty 50" title="Sectors">
      <div className="panel">
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute"><span className="flex items-center gap-1.5"><i className="h-2 w-5 rounded-r bg-brand" />Your portfolio</span><span className="flex items-center gap-1.5"><i className="h-3.5 w-[3px] rounded-full bg-ink" />Nifty 50</span><span>Tap a sector for its stocks</span></div>
        {sectors.map((r) => (
          <details key={r.sector} className="group border-b border-line last:border-0">
            <summary className="cursor-pointer list-none py-2.5 [&::-webkit-details-marker]:hidden">
              <div className="flex items-baseline justify-between gap-3 text-sm"><b>{r.sector}<span className="ml-1.5 inline-block text-mute transition-transform group-open:rotate-90" aria-hidden>›</span></b>
                <span className="whitespace-nowrap"><b className="num">{r.weight.toFixed(1)}%</b>{r.nifty != null && <span className="text-mute tabular-nums"> · Nifty {r.nifty.toFixed(1)}%</span>}</span></div>
              <div className="relative mt-1.5 h-3.5">
                <i className="absolute top-[3px] left-0 h-2 rounded-r bg-brand" style={{ width: `${(r.weight / scale) * 100}%` }} />
                {r.nifty != null && <i className="absolute top-0 h-full w-[3px] rounded-full bg-ink ring-2 ring-panel" style={{ left: `calc(${(r.nifty / scale) * 100}% - 3px)` }} />}
              </div>
            </summary>
            <div className="flex flex-wrap gap-1.5 pb-3">{r.parts.map((p) => <span key={p.sym} className="tag">{p.sym}{p.via && " (inside the fund)"} <span className="tabular-nums">{p.weight.toFixed(1)}%</span></span>)}</div>
          </details>
        ))}
        <p className="mute mt-3 text-[13px]">{hasNifty && "Nifty 50 funds are split into the sectors they hold. "}Nifty weights are from the NSE factsheet of {fd(NIFTY_AS_OF)}.{unknown && ` No sector found for ${unknown.parts.slice(0, 5).map((p) => p.sym).join(", ")}.`}</p>
      </div>
    </Section>
  </>;
}
