"use client";
import { useDesk } from "@/lib/store";
import { all, cfg, IDEA_STATUS, px } from "@/lib/domain";
import { inr, pct } from "@/lib/format";
import type { Idea } from "@/lib/types";
import { useActions } from "@/components/actions";
import { Card, Cards, Empty, Section, SymBadge, Tag } from "@/components/ui";

const PLAYBOOK = [
  ["Sector themes with a real driver", "Policy (PLI, defence, railways, power grid), a commodity cycle or a rate cycle. Buy the leaders where earnings are already turning, not the stories."],
  ["Earnings momentum", "Companies that beat estimates two or three quarters in a row tend to keep drifting. Enter after the results, once the number is known."],
  ["Under-followed small and mid caps", "Few analysts cover them, so reading annual reports and concall transcripts is a real edge. They are harder to sell, so size them smaller."],
  ["Rules that protect you", "Exit plan before entry. 5 to 10% max per stock. Keep a SIP in an index fund as your core. Compare every closed trade with the Nifty: beating it is the test."],
];

export default function Ideas() {
  const { items } = useDesk();
  const act = useActions();
  const c = cfg(items);
  const list = all<Idea>(items, "idea").sort((a, b) => IDEA_STATUS.indexOf(a.status) - IDEA_STATUS.indexOf(b.status) || ((a.created || "") < (b.created || "") ? 1 : -1));
  return <>
    <Section eyebrow={`${list.length} ideas`} title="Ideas and watchlist" action={<button className="btn btn-pri" onClick={() => act.idea()}>New idea</button>}>
      <p className="mute mb-3">Every idea needs a thesis, an exit plan and a &quot;why now&quot;. {c.holdDays > 0 ? `With a ${c.holdDays}-day minimum hold, judge ideas by where they could be in 2 to 12 months, not next week.` : "Judge ideas by where they could be in a few months, not next week."}
        {c.capital ? ` A full position at ${c.maxPct}% of your ₹${c.capital.toLocaleString("en-IN")} is ${inr(c.capital * c.maxPct / 100)}.` : " Set your capital in Setup to get position sizes."}</p>
      {list.length ? <Cards>{list.map((i) => {
        const up = i.entry && i.target ? (i.target - i.entry) / i.entry * 100 : NaN, dn = i.entry && i.stop ? (i.stop - i.entry) / i.entry * 100 : NaN;
        const rr = isFinite(up) && isFinite(dn) && dn < 0 ? (up / -dn).toFixed(1) : null, ok = [i.c1, i.c2, i.c3].filter(Boolean).length, p = px(items, i.sym);
        return (
          <Card key={i.id}>
            <div className="flex items-center gap-3"><SymBadge sym={i.sym} /><div className="min-w-0 flex-1"><h3 className="text-lg">{i.sym}</h3>{i.theme && <p className="text-xs text-mute">{i.theme}</p>}</div><Tag dot tone={i.status === "Ready" ? "warn" : i.status === "Bought" ? "ok" : "brand"}>{i.status}</Tag></div>
            <p>{i.thesis || "No thesis yet."}</p>
            {i.trigger && <p className="mute">Why now: {i.trigger}</p>}
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="text-[11px] text-mute">Entry</span><b className="num block text-base">{inr(i.entry, 1)}</b></div>
              <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="text-[11px] text-mute">Target</span><b className="num block text-base">{inr(i.target, 1)}</b><span className="text-ok">{pct(up)}</span></div>
              <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="text-[11px] text-mute">Exit if</span><b className="num block text-base">{inr(i.stop, 1)}</b><span className="text-hot">{pct(dn)}</span></div>
            </div>
            <p className="mute">{rr && `Reward to risk ${rr} : 1 · `}Checklist {ok}/3{p ? ` · Last price ${inr(p, 1)}` : ""}{c.capital && i.entry ? ` · Size ${Math.floor(c.capital * c.maxPct / 100 / i.entry)} sh` : ""}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              <button className="btn btn-sm" onClick={() => act.idea(i)}>Edit</button>
              {(i.status === "Watching" || i.status === "Ready") && <button className="btn btn-sm" onClick={() => act.fromIdea(i)}>Start trade</button>}
              <button className="btn btn-sm" onClick={() => act.remove(i)}>Delete</button>
            </div>
          </Card>
        );
      })}</Cards> : <Empty icon="💡"><p>No ideas yet. Start with a theme you understand: a sector with a clear policy push, a company whose results beat for two quarters, or something you see growing in daily life. Write down why it should be worth more in 6 months.</p></Empty>}
    </Section>
    <Section eyebrow="Playbook" title={c.holdDays > 0 ? `Finding niches with a ${c.holdDays}-day hold` : "Finding niches"}>
      <Cards>{PLAYBOOK.map(([h, p]) => <Card key={h}><span className="grid size-10 place-items-center rounded-2xl bg-accentsoft text-lg">{["🎯", "📊", "🔍", "🛡"][PLAYBOOK.findIndex((x) => x[0] === h)]}</span><h3 className="text-lg">{h}</h3><p className="mute">{p}</p></Card>)}</Cards>
    </Section>
  </>;
}
