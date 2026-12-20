"use client";
import { useRef, useState } from "react";
import { useDesk } from "@/lib/store";
import { all, cfg, IDEA_STATUS, px } from "@/lib/domain";
import { fd, inr, pct, today } from "@/lib/format";
import { DOC_TYPES, extractText } from "@/lib/extract";
import { useSheet } from "@/components/sheet";
import type { Doc, Idea } from "@/lib/types";
import { useActions } from "@/components/actions";
import { Decide } from "@/components/decide";
import { Card, Cards, CALL_TONE, Empty, Section, Sources, SymBadge, Tag } from "@/components/ui";

const PLAYBOOK = [
  ["Sector themes with a real driver", "Policy (PLI, defence, railways, power grid), a commodity cycle or a rate cycle. Buy the leaders where earnings are already turning, not the stories."],
  ["Earnings momentum", "Companies that beat estimates two or three quarters in a row tend to keep drifting. Enter after the results, once the number is known."],
  ["Under-followed small and mid caps", "Few analysts cover them, so reading annual reports and concall transcripts is a real edge. They are harder to sell, so size them smaller."],
  ["Rules that protect you", "Exit plan before entry. 5 to 10% max per stock. Keep a SIP in an index fund as your core. Compare every closed trade with the Nifty: beating it is the test."],
];

const kb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

function Docs({ idea }: { idea: Idea }) {
  const { items, put, del, flash } = useDesk();
  const { open } = useSheet();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const docs = all<Doc>(items, "doc").filter((d) => d.ideaId === idea.id).sort((a, b) => (a.added < b.added ? -1 : 1));
  const upload = async (files: FileList | null) => {
    for (const f of [...(files || [])]) {
      if (f.size > 25e6) { flash(`${f.name} is over 25 MB; split it or save the key pages.`); continue; }
      setBusy(`Reading ${f.name}…`);
      try {
        const r = await extractText(f);
        const body = r.text.replace(/--- Page \d+ ---/g, "").trim().length, thin = r.pages ? body < 25 * r.pages : body === 0;
        await put({ id: "", type: "doc", ideaId: idea.id, name: f.name, size: f.size, pages: r.pages, added: today(), text: r.text, truncated: r.truncated,
          note: thin ? "Little or no text found: it may be a scanned image. Type the key points into the thesis instead." : undefined } as Doc,
          { ...idea, ask: true });
        flash(thin ? `${f.name}: little readable text found (scanned?).` : `${f.name} added. Claude will read it in the next morning run.`);
      } catch (e) { flash(`Could not read ${f.name}: ${(e as Error).message}`); }
    }
    setBusy(""); if (input.current) input.current.value = "";
  };
  const view = (d: Doc) => open(d.name, <div className="text-sm">
    <p className="mute mb-2">{d.pages ? `${d.pages} pages · ` : ""}{d.text.length.toLocaleString("en-IN")} characters read{d.truncated ? " (long document: only the first part is kept)" : ""}. This is exactly what Claude sees.</p>
    <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-panel2 p-3 font-sans text-[13px]">{d.text.slice(0, 20000) || "No text found."}{d.text.length > 20000 ? "\n\n…" : ""}</pre>
  </div>);
  return <div className="grid gap-1.5">
    {docs.map((d) => <div key={d.id} className="flex items-center gap-2 rounded-xl bg-panel2 px-3 py-2 text-sm">
      <span aria-hidden>📄</span>
      <button className="min-w-0 flex-1 text-left" onClick={() => view(d)}><b className="block truncate">{d.name}</b>
        <span className={d.note ? "text-warn" : "text-mute"}>{d.note || `${d.pages ? `${d.pages} pages · ` : ""}${kb(d.size)} · added ${fd(d.added)}${idea.review?.docs?.includes(d.name) ? " · read by Claude" : ""}`}</span></button>
      <button className="btn btn-sm" onClick={() => del(d.id)} aria-label={`Remove ${d.name}`}>✕</button>
    </div>)}
    <input ref={input} type="file" accept={DOC_TYPES} multiple hidden onChange={(e) => void upload(e.target.files)} />
    <button className="btn btn-sm self-start" disabled={!!busy} onClick={() => input.current?.click()}>{busy || "📎 Attach PDF or notes"}</button>
  </div>;
}

export default function Ideas() {
  const { items } = useDesk();
  const act = useActions();
  const c = cfg(items);
  const list = all<Idea>(items, "idea").sort((a, b) => IDEA_STATUS.indexOf(a.status) - IDEA_STATUS.indexOf(b.status) || ((a.created || "") < (b.created || "") ? 1 : -1));
  return <>
    <Section eyebrow={`${list.length} ideas`} title="Ideas and watchlist" action={<button className="btn btn-pri" onClick={() => act.idea()}>New idea</button>}>
      <p className="mute mb-3">Ideas for Claude to weigh in the morning runs and the weekly plan. Attach a PDF or your notes as evidence: only the text is kept, privately with the idea. Every idea needs a thesis, an exit plan and a &quot;why now&quot;. {c.holdDays > 0 ? `With a ${c.holdDays}-day minimum hold, judge ideas by where they could be in 2 to 12 months, not next week.` : "Judge ideas by where they could be in a few months, not next week."}
        {c.capital ? ` A full position at ${c.maxPct}% of your ₹${c.capital.toLocaleString("en-IN")} is ${inr(c.capital * c.maxPct / 100)}.` : " Add capital to get position sizes."}</p>
      {list.length ? <Cards>{list.map((i) => {
        const up = i.entry && i.target ? (i.target - i.entry) / i.entry * 100 : NaN, dn = i.entry && i.stop ? (i.stop - i.entry) / i.entry * 100 : NaN;
        const rr = isFinite(up) && isFinite(dn) && dn < 0 ? (up / -dn).toFixed(1) : null, ok = [i.c1, i.c2, i.c3].filter(Boolean).length, p = px(items, i.sym);
        return (
          <Card key={i.id}>
            <div className="flex items-center gap-3"><SymBadge sym={i.sym} /><div className="min-w-0 flex-1"><h3 className="text-lg">{i.sym}</h3>{i.theme && <p className="text-xs text-mute">{i.theme}</p>}</div><Tag dot tone={i.status === "Ready" ? "warn" : i.status === "Bought" ? "ok" : "brand"}>{i.status}</Tag></div>
            <p>{i.thesis || "No thesis yet."}</p>
            {i.trigger && <p className="mute">Why now: {i.trigger}</p>}
            {i.review ? <div className="rounded-2xl border border-brand/25 bg-brandsoft/60 p-3 text-sm">
              <div className="mb-1 flex items-center gap-2"><b>Claude&apos;s take</b><Tag tone={CALL_TONE[i.review.verdict] || "brand"}>{i.review.verdict}</Tag><span className="ml-auto text-xs text-mute">{fd(i.review.date)}</span></div>
              <p>{i.review.notes}</p><Sources list={i.review.sources} max={3} />
              <Decide src="review" sym={i.sym} call={i.review.verdict} recDate={i.review.date} />
            </div> : null}
            {i.ask && i.status !== "Dropped" && <p className="flex items-center gap-2 text-sm font-semibold text-warn"><span className="size-2 animate-pulse rounded-full bg-accent" />{i.review ? "Changed since: Claude re-checks it in the next morning run" : "Claude checks this in the next morning run"}</p>}
            <Docs idea={i} />
            {(i.entry || i.target || i.stop) ? <div className="grid grid-cols-3 gap-2 text-sm">
              <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="text-[11px] text-mute">Entry</span><b className="num block text-base">{inr(i.entry, 1)}</b></div>
              <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="text-[11px] text-mute">Target</span><b className="num block text-base">{inr(i.target, 1)}</b><span className="text-ok">{pct(up)}</span></div>
              <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="text-[11px] text-mute">Exit if</span><b className="num block text-base">{inr(i.stop, 1)}</b><span className="text-hot">{pct(dn)}</span></div>
            </div> : null}
            <p className="mute">{rr && `Reward to risk ${rr} : 1 · `}Checklist {ok}/3{p ? ` · Last price ${inr(p, 1)}` : ""}{c.capital && i.entry ? ` · Max ${Math.floor(c.capital * c.maxPct / 100 / i.entry)} sh at your ${c.maxPct}% limit` : ""}</p>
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
