"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useDesk } from "@/lib/store";
import { fd, fds, pct } from "@/lib/format";
import { useHistory } from "@/lib/history";
import { firstVerdict, JUDGE_DAYS, newCalls, priceNeeds, scoreCalls, tally, type Scored } from "@/lib/scorecard";
import { CALL_TONE, cx, Empty, Section, SymBadge, Tag } from "./ui";

/** Keeps a copy of each new call the first time the desk shows it, because the next run overwrites the review. */
export function useKeepCalls() {
  const { items, mode, put } = useDesk();
  useEffect(() => {
    if (mode !== "ready") return;
    const fresh = newCalls(items);
    if (fresh.length) void put(...fresh);
  }, [items, mode, put]);
}

const pts = (v: number | null | undefined) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`);
const good = (v: number | null | undefined) => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "text-ok" : "text-hot");

const Tile = ({ label, value, sub, className }: { label: string; value: ReactNode; sub: string; className?: string }) => (
  <div className="rounded-2xl bg-panel2 px-3.5 py-3">
    <span className="block text-[12px] text-mute">{label}</span>
    <span className={cx("num block text-[22px] leading-tight md:text-[26px]", className)}>{value}</span>
    <span className="block text-[12px] text-mute">{sub}</span>
  </div>
);

const FILTERS = [["all", "All"], ["followed", "Followed"], ["rejected", "Rejected"], ["none", "No answer"]] as const;
type Filter = (typeof FILTERS)[number][0];
const followed = (x: Scored) => x.answer === "acted" || x.answer === "accepted";
const matches = (x: Scored, f: Filter) => f === "all" || (f === "followed" ? followed(x) : x.answer === f);

const KINDS: [string, (x: Scored) => boolean][] = [
  ["Buy and Add", (x) => x.dir === "up"],
  ["Trim, Exit and Sell", (x) => x.dir === "down" && x.call !== "Avoid"],
  ["Avoid", (x) => x.call === "Avoid"],
  ["You followed", followed],
  ["You rejected", (x) => x.answer === "rejected"],
  ["No answer", (x) => x.answer === "none"],
];

export function Scorecard() {
  const { items, demo } = useDesk();
  const need = useMemo(() => priceNeeds(items), [items]);
  const hist = useHistory(need.syms, need.from);
  const list = useMemo(() => (hist.series ? scoreCalls(items, hist.series) : []), [items, hist.series]);
  const [f, setF] = useState<Filter>("all");

  const judged = list.filter((x) => x.state === "scored"), early = list.filter((x) => x.state === "early");
  // Until something is old enough to judge, show how the young calls stand and say so.
  const basis = judged.length ? judged : early, isEarly = !judged.length;
  const all = tally(basis), yes = tally(basis.filter(followed)), no = tally(basis.filter((x) => x.answer === "rejected"));
  const verdict = firstVerdict(list);
  const live = list.filter((x) => x.state === "scored" || x.state === "early");
  const waiting = list.filter((x) => x.state === "waiting"), unscored = list.filter((x) => x.state === "index" || x.state === "noprice");
  const shown = live.filter((x) => matches(x, f));

  return <>
    <Section eyebrow={list.length ? `${list.length} calls since ${fd(need.from)}` : "Track record"} title="Claude's scorecard">
      {!need.from ? <Empty icon="🎯">No calls yet. After Claude&apos;s next review, each call is kept here and measured against the Nifty 50, including the ones you reject.</Empty>
        : <div className="panel">
          {hist.loading && <div className="grid gap-3"><div className="skeleton h-20 rounded-2xl" /><div className="skeleton h-40 rounded-2xl" /></div>}
          {hist.err && <p className="rounded-2xl bg-hotsoft px-4 py-3 text-sm text-hot">Couldn&apos;t load daily prices right now ({hist.err}). Try again later.</p>}
          {hist.series && <>
            {isEarly && <p className="mb-4 rounded-2xl bg-accentsoft px-4 py-3 text-sm text-warn"><b>Too early to judge.</b> {early.length
              ? <>A call needs {JUDGE_DAYS} days before its result means much, and none has had that yet. The first is ready on {fd(verdict)}. Until then these are early readings.</>
              : <>None of the calls can be measured yet: they are waiting for their buy range or have no price history.</>}</p>}
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <Tile label={isEarly ? "Ahead so far" : "Right against the Nifty"} value={all.n ? `${all.right} of ${all.n}` : "–"} sub={all.n ? `${Math.round(all.right / all.n * 100)}% of ${isEarly ? "young" : "judged"} calls` : "nothing to measure"} />
              <Tile label="Average result vs Nifty" value={pts(all.edge)} className={good(all.edge)} sub="percentage points per call" />
              <Tile label="Calls you followed" value={pts(yes.edge)} className={good(yes.edge)} sub={yes.n ? `${yes.right} of ${yes.n} right` : "none yet"} />
              <Tile label="Calls you rejected" value={pts(no.edge)} className={good(no.edge)} sub={no.n ? (no.edge! > 0 ? `${no.right} of ${no.n} right: following would have helped` : `${no.right} of ${no.n} right: you did well to skip`) : "none yet"} />
            </div>
            {basis.length > 0 && <table className="mt-5 w-full text-sm tabular-nums">
              <thead className="text-left text-mute"><tr><th className="py-2 font-semibold">{isEarly ? "Early readings" : `Judged calls (${JUDGE_DAYS}+ days)`}</th><th className="text-right font-semibold">Right</th><th className="text-right font-semibold">vs Nifty</th></tr></thead>
              <tbody>{KINDS.map(([label, test]) => { const k = tally(basis.filter(test)); return k.n ? (
                <tr key={label} className="border-t border-line"><td className="py-2">{label}</td><td className="text-right">{k.right} of {k.n}</td><td className={cx("text-right font-semibold", good(k.edge))}>{pts(k.edge)}</td></tr>) : null; })}</tbody>
            </table>}
            {!isEarly && judged.length < 20 && <p className="mute mt-3 text-[13px]">Only {judged.length} {judged.length === 1 ? "call has" : "calls have"} been judged so far. Luck still plays a big part below about 20.</p>}
          </>}
        </div>}
    </Section>

    {live.length > 0 && <Section title="Every call" eyebrow="Newest first" action={
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter calls">{FILTERS.map(([k, label]) => (
        <button key={k} className={cx("btn btn-sm", f === k && "btn-pri")} aria-pressed={f === k} onClick={() => setF(k)}>{label} {live.filter((x) => matches(x, k)).length}</button>))}</div>}>
      {shown.length ? <div className="grid gap-3 lg:grid-cols-2">{shown.map((x) => <CallCard key={x.id} x={x} />)}</div> : <Empty icon="🎯">No calls here.</Empty>}
    </Section>}

    {waiting.length > 0 && <Section title="Waiting for a price" eyebrow="Counted once the buy range is reached">
      <div className="panel grid gap-3">{waiting.map((x) => <Row key={x.id} x={x}>{x.ended ? `Never reached its range before Claude changed the call on ${fds(x.end)}` : x.entryHigh ? `Buy range ₹${x.entryLow?.toLocaleString("en-IN")}–${x.entryHigh.toLocaleString("en-IN")}` : "No buy range given"}</Row>)}</div>
    </Section>}
    {unscored.length > 0 && <Section title="Not scored" eyebrow="Listed so nothing is hidden">
      <div className="panel grid gap-3">{unscored.map((x) => <Row key={x.id} x={x}>{x.state === "index" ? "Holds the Nifty 50 itself, so it can't beat it" : "No price history under this symbol"}</Row>)}</div>
    </Section>}

    {need.from && <p className="mute mb-7 text-[13px]">Each call is measured from the market close on the day it was made (or the first close inside its buy range) to today, or to the day Claude made the opposite call. A Buy or Add is right if the stock did better than the Nifty 50 over the same days; a Trim, Exit or Avoid is right if it did worse. The same call repeated within 90 days counts once. {demo ? "Prices are made up in the demo." : "Daily closing prices, without dividends or charges."} Your own buy and sell prices are on <Link className="underline" href="/returns">Returns</Link>.</p>}
  </>;
}

function AnswerTag({ x }: { x: Scored }) {
  if (x.answer === "acted") return <Tag tone="ok" dot>{x.dir === "up" ? "You bought" : "You sold"}</Tag>;
  if (x.answer === "accepted") return <Tag tone="ok" dot>Accepted</Tag>;
  if (x.answer === "rejected") return <Tag tone="hot" dot>Rejected</Tag>;
  return <Tag>No answer</Tag>;
}

function CallCard({ x }: { x: Scored }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-3.5 shadow-card">
      <div className="flex items-center gap-3">
        <SymBadge sym={x.sym} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><b className="truncate font-display text-lg">{x.sym}</b><Tag tone={CALL_TONE[x.call] || "hot"}>{x.call}</Tag></div>
          <p className="text-xs text-mute">{fd(x.since)}{x.start !== x.since ? ` · in range ${fds(x.start)}` : ""} · {x.days} {x.days === 1 ? "day" : "days"}{x.ended ? `, ended ${fds(x.end)}` : ""}</p>
        </div>
        <AnswerTag x={x} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="block text-[11px] text-mute">Stock</span><b className="num">{pct(x.stock)}</b></div>
        <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="block text-[11px] text-mute">Nifty 50</span><b className="num">{pct(x.nifty)}</b></div>
        <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="block text-[11px] text-mute">Call result</span><b className={cx("num", good(x.edge))}>{pts(x.edge)} pts</b></div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {x.state === "early" ? <Tag tone="warn">Too early to judge</Tag> : <Tag tone={x.edge! > 0 ? "ok" : "hot"}>{x.edge! > 0 ? "Right" : "Wrong"} vs Nifty</Tag>}
        {x.hitTarget && <Tag tone="ok">Reached ₹{x.target!.toLocaleString("en-IN")} target</Tag>}
        <span className="text-xs text-mute">₹{x.from!.toLocaleString("en-IN")} → ₹{x.to!.toLocaleString("en-IN")}</span>
      </div>
      {x.why && <p className="mt-2 text-[13px]">You said: {x.why}</p>}
      {x.reason && <details className="mt-2 text-[13px]"><summary className="cursor-pointer font-semibold text-brand">Why Claude made this call</summary><p className="mt-1 text-mute">{x.reason}</p></details>}
    </div>
  );
}

const Row = ({ x, children }: { x: Scored; children: ReactNode }) => (
  <div className="flex items-center gap-3"><SymBadge sym={x.sym} size="size-9" />
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b>{x.sym}</b><Tag tone={CALL_TONE[x.call] || "hot"}>{x.call}</Tag><span className="text-xs text-mute">{fd(x.since)}</span></div>
      <p className="text-[13px] text-mute">{children}</p></div><AnswerTag x={x} /></div>
);
