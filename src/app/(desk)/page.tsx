"use client";
import Link from "next/link";
import { useDesk } from "@/lib/store";
import { all, cfg, events, isOpen, needsPreclear, nextLabel, openLots, plan, tradeInfo } from "@/lib/domain";
import { diff, inr, today } from "@/lib/format";
import type { Idea, Trade } from "@/lib/types";
import { useActions } from "@/components/actions";
import { BriefSection, CapitalCard, EventRows, LockRows, PlanSection, ReviewSection, StageTag } from "@/components/widgets";
import { Onboarding } from "@/components/onboarding";
import { Empty, Grid, Section, SymBadge } from "@/components/ui";

export default function Home() {
  const { items } = useDesk();
  const act = useActions();
  const ev = events(items).filter((e) => diff(today(), e.date) <= 30);
  const pend = all<Trade>(items, "clr").filter((x) => isOpen(tradeInfo(x).st));
  const ready = all<Idea>(items, "idea").filter((i) => i.status === "Ready");
  const c = cfg(items);
  if (!items.get("settings") && !plan(items)) return <Onboarding />;
  return <>
    {(pend.length > 0 || ready.length > 0) && (
      <Section title="Needs your attention" eyebrow={`${pend.length + ready.length} open`}>
        <div className="stagger -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] md:px-0">
          {pend.map((x) => (
            <div key={x.id} className="flex min-w-[17rem] snap-start flex-col gap-3 rounded-3xl border border-line bg-panel p-4 shadow-card">
              <div className="flex items-center gap-3"><SymBadge sym={x.sym} />
                <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-mute">{x.side}</p><b className="block truncate font-display text-lg">{x.sym}</b></div></div>
              <StageTag t={x} />
              <p className="text-sm text-mute">{x.qty ?? "?"} {x.price ? `@ ${inr(x.price, 2)}` : ""}{x.qty && x.price ? ` · ${inr(x.qty * x.price)}` : ""}</p>
              <button className="btn btn-pri btn-sm self-start" onClick={() => act.advance(x)}>{nextLabel(tradeInfo(x).st, needsPreclear(items))}</button>
            </div>
          ))}
          {ready.map((i) => (
            <div key={i.id} className="flex min-w-[17rem] snap-start flex-col gap-3 rounded-3xl border border-dashed border-accent bg-accentsoft/50 p-4">
              <div className="flex items-center gap-3"><SymBadge sym={i.sym} /><div><p className="text-xs font-semibold text-mute">Idea marked Ready</p><b className="font-display text-lg">{i.sym}</b></div></div>
              <button className="btn btn-sm self-start" onClick={() => act.fromIdea(i)}>Start trade →</button>
            </div>
          ))}
        </div>
      </Section>
    )}
    {!items.get("prefs") && (
      <Link href="/profile" className="group mb-7 flex items-center gap-4 rounded-3xl border border-brand/30 bg-brandsoft p-4 shadow-card transition-transform active:scale-[.99] md:mb-10 md:hover:-translate-y-0.5">
        <span className="grid size-12 flex-none place-items-center rounded-2xl bg-panel text-2xl">🧭</span>
        <span className="flex-1"><b className="block font-display text-lg">Tell Claude how you like to invest</b><span className="text-sm text-mute">Risk, horizon, goals and sectors, so the plan fits you. Takes a minute.</span></span>
        <span className="text-brand transition-transform group-hover:translate-x-1">→</span>
      </Link>
    )}
    <CapitalCard />
    {plan(items) ? <PlanSection /> : <ReviewSection />}
    <Grid>
      {c.holdDays > 0 ? <Section title={`The ${c.holdDays}-day lock`} eyebrow="A stock unlocks as a whole, counted from its latest buy">
        <div className="panel"><LockRows lots={openLots(items)} /></div>
      </Section> : <div />}
      <Section title="Next 30 days" eyebrow="Unlocks, results, dividends"><div className="panel p-2 md:p-3"><EventRows list={ev} max={8} /></div></Section>
    </Grid>
    <BriefSection />
    {!pend.length && !ready.length && <Empty icon="✓">All clear. No trades in progress or ideas marked Ready.</Empty>}
  </>;
}
