"use client";
import { useDesk } from "@/lib/store";
import { all, cfg, needsPreclear, nextLabel, stagesFor, tradeCount, tradeInfo } from "@/lib/domain";
import { fd, inr } from "@/lib/format";
import type { Trade } from "@/lib/types";
import { useActions } from "@/components/actions";
import { RelockNote, StageTag } from "@/components/widgets";
import { Card, Section, SymBadge } from "@/components/ui";

export default function Trades() {
  const { items } = useDesk();
  const act = useActions();
  const pre = needsPreclear(items), stages = stagesFor(pre);
  const list = all<Trade>(items, "clr");
  const active = list.filter((x) => !["Executed", "Cancelled"].includes(tradeInfo(x).st));
  const done = list.filter((x) => ["Executed", "Cancelled"].includes(tradeInfo(x).st))
    .sort((a, b) => ((a.execDate || a.reqDate || "") < (b.execDate || b.reqDate || "") ? 1 : -1)).slice(0, 20);
  const board = (sell: boolean) => (
    <div className={`grid gap-5 ${pre ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      {stages.slice(0, -1).map((st) => {
        const col = active.filter((x) => (x.side === "Sell") === sell && tradeInfo(x).st === st);
        return (
          <div key={st}>
            <div className="mb-2.5 flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-bg">{stages.indexOf(st) + 1}</span><h3 className="text-base">{st}</h3><span className="tag">{col.length}</span></div>
            <div className="stagger grid gap-3 rounded-3xl border border-dashed border-line p-2">
              {col.length ? col.map((x) => (
                <Card key={x.id}>
                  <div className="flex items-center gap-3"><SymBadge sym={x.sym} /><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-mute">{x.side === "Apply IPO" ? "IPO" : x.side}</p><h3 className="text-lg">{x.sym}</h3></div><StageTag t={x} /></div>
                  <p>{x.qty ?? "?"} {x.kind === "Bond" ? "units" : "sh"}{x.price ? ` @ ${inr(x.price, 2)}` : ""}{x.qty && x.price ? ` · ${inr(x.qty * x.price)}` : ""}</p>
                  {x.note && <p className="mute">{x.note}</p>}
                  {!sell && <RelockNote sym={x.sym} />}
                  <div className="mt-auto flex flex-wrap gap-2">
                    <button className="btn btn-sm btn-pri" onClick={() => act.advance(x)}>{nextLabel(tradeInfo(x).st, pre)}</button>
                    <button className="btn btn-sm" onClick={() => act.trade(x)}>Edit</button>
                    <button className="btn btn-sm" onClick={() => act.cancel(x)}>Cancel</button>
                  </div>
                </Card>
              )) : <p className="mute px-2 py-3 text-center">Nothing here</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
  const tc = tradeCount(items);
  return <>
    {tc.cap > 0 && (
      <div className={`panel mb-6 flex flex-wrap items-center gap-4 ${tc.left <= 5 ? "border-hot/40" : ""}`}>
        <div className="min-w-[9rem] flex-1">
          <p className="eyebrow mb-1">Trade limit · {tc.label}</p>
          <p className="text-[15px]"><b className="num text-2xl">{tc.used}</b> <span className="text-mute">of {tc.cap} trades used · </span><b className={tc.left <= 5 ? "text-hot" : "text-ok"}>{tc.left} left</b><span className="text-mute"> · resets {fd(tc.next)}</span></p>
          <p className="mute mt-1 text-xs">Same stock, same direction, same day is one trade. Mutual funds don&apos;t count.{tc.open ? ` ${tc.open} open in the pipeline will use more if executed on different days.` : ""}</p>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-panel2 md:w-64"><i className={`block h-full rounded-full ${tc.left <= 5 ? "bg-hot" : "bg-brand"}`} style={{ width: `${Math.min(100, (tc.used / tc.cap) * 100)}%` }} /></div>
      </div>
    )}
    <Section eyebrow="Pipeline" title="Buying" action={<button className="btn btn-pri" onClick={() => act.trade()}>New trade</button>}>
      <p className="mute mb-4 max-w-3xl">{pre ? <>Move each trade along as you go: Planned, then Pre-cleared (on your office laptop), then Order entered in Kite, then Executed. Executed adds the lot to Holdings and starts the {cfg(items).holdDays}-day clock for every share of that stock, including ones you already held. Approval is same-day, so a trade still open after its clearance day is flagged.</> : <>Move each trade along as you go: Planned, then Order entered in Kite, then Executed. Executed adds the lot to Holdings{cfg(items).holdDays > 0 ? ` and starts the ${cfg(items).holdDays}-day clock` : ""}.</>}</p>
      {board(false)}
    </Section>
    <Section eyebrow="Pipeline" title="Selling"><p className="mute mb-4">Start a sale from Holdings.{cfg(items).holdDays > 0 ? " A stock can be sold only once the lock from its latest buy is over." : ""}</p>{board(true)}</Section>
    {done.length > 0 && <Section title="Done">
      <div className="panel">{done.map((x) => (
        <div key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line py-3 last:border-0"><SymBadge sym={x.sym} size="size-8" />
          <span className="mute w-[5.5em]">{fd(x.execDate || x.reqDate)}</span>
          <b className="min-w-[7em] flex-1">{x.side} {x.sym}</b>
          <span className="tabular-nums">{x.qty ?? ""}{x.price ? ` @ ${inr(x.price, 2)}` : ""}</span>
          <StageTag t={x} />
          <button className="btn btn-sm" onClick={() => act.remove(x)}>Delete</button>
        </div>
      ))}</div>
    </Section>}
  </>;
}
