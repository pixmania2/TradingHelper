"use client";
import Link from "next/link";
import { useDesk } from "@/lib/store";
import { capitalInfo, cfg, lotInfo, openLots, plan, planBought, relock, tradeCount, tradeInfo, type UpcomingEvent } from "@/lib/domain";
import { diff, fd, fds, inr, pd, today } from "@/lib/format";
import type { Advice, Brief, Lot, Trade } from "@/lib/types";
import { useActions } from "./actions";
import { Decide } from "./decide";
import { CALL_TONE, cx, Empty, Section, Sources, SymBadge, symHue, Tag } from "./ui";

const KIND_TONE: Record<string, string> = { "Sell-eligible": "ok", "Long-term": "brand", "Clearance ends": "hot", Results: "warn", "Ex-dividend": "warn", "Split/Bonus": "warn", "IPO closes": "hot" };
const STAGE_TONE: Record<string, string> = { Planned: "brand", "Pre-cleared": "warn", "Order entered": "hot", Executed: "ok" };

export function StageTag({ t }: { t: Trade }) {
  const i = tradeInfo(t);
  return <span className="inline-flex flex-wrap gap-1"><Tag dot tone={STAGE_TONE[i.st]}>{i.st}</Tag>{i.lapsed && <Tag tone="hot">cleared {fds(i.pre)}, may have lapsed</Tag>}</span>;
}

/** Warns that buying more of a held stock restarts its hold. */
export function RelockNote({ sym }: { sym: string }) {
  const { items } = useDesk();
  const r = relock(items, sym);
  if (!r) return null;
  return <p className="mt-2 rounded-xl bg-panel2 px-3 py-2 text-[13px] text-mute">Buying more restarts the {cfg(items).holdDays}-day hold on the {r.held} you own: {r.free ? "free to sell now" : `free on ${fd(r.from)}`}, but locked till {fd(r.to)} if you buy today.</p>;
}

export function LockRows({ lots }: { lots: Lot[] }) {
  const { items } = useDesk();
  const c = cfg(items);
  if (!lots.length) return <Empty icon="⏳">No open lots yet. Record a buy, or import your tradebook from Console on the Holdings tab.</Empty>;
  const rows = [...new Set(lots.map((l) => l.sym))].map((sym) => { const L = lots.filter((l) => l.sym === sym); return { l: L[0], qty: L.reduce((a, x) => a + x.qty, 0), buys: L.length }; })
    .sort((a, b) => lotInfo(items, a.l).left - lotInfo(items, b.l).left);
  return <div className="stagger grid gap-4">{rows.map(({ l, qty, buys }, idx) => {
    const i = lotInfo(items, l), w = Math.max(4, Math.min(100, i.held / c.holdDays * 100));
    return (
      <div key={l.sym}>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5"><SymBadge sym={l.sym} size="size-8" /><div className="leading-tight"><b className="font-display">{l.sym}</b> <span className="mute whitespace-nowrap">{qty} sh</span>{buys > 1 && <span className="block text-xs text-mute">last bought {fds(i.last)}</span>}</div></div>
          {i.ok ? <Tag tone="ok" dot>Free since {fds(i.el)}</Tag> : <span className="flex-none text-sm"><b className="num text-base">{i.left}</b> <span className="text-mute">days · {fds(i.el)}</span></span>}
        </div>
        <div className="relative h-3 overflow-hidden rounded-full bg-panel2" title={`${i.held} of ${c.holdDays} days`}>
          <i className={cx("absolute inset-y-0 left-0 block origin-left animate-grow rounded-full", i.ok ? "bg-gradient-to-r from-[#10b981] to-[#4ade9b]" : "bg-gradient-to-r from-brand to-hot")}
            style={{ width: `${w}%`, animationDelay: `${idx * 80}ms` }} />
        </div>
      </div>
    );
  })}</div>;
}

export function EventRows({ list, max = 200 }: { list: UpcomingEvent[]; max?: number }) {
  const { items } = useDesk();
  const act = useActions();
  if (!list.length) return <Empty icon="📅">Nothing coming up. Add results dates and dividends on the Upcoming tab.</Empty>;
  return <div className="stagger grid gap-1">{list.slice(0, max).map((e, k) => {
    const d = diff(today(), e.date), dt = pd(e.date);
    return (
      <div key={e.id || k} className="flex gap-3 rounded-2xl p-2 transition-colors hover:bg-panel2">
        <div className="grid w-14 flex-none overflow-hidden rounded-2xl border border-line bg-panel text-center leading-none">
          <span className="bg-brand py-1 text-[10px] font-bold uppercase tracking-wider text-onbrand">{dt.toLocaleDateString("en-IN", { month: "short" })}</span>
          <span className="num py-1.5 text-xl">{dt.getDate()}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5"><Tag tone={KIND_TONE[e.kind]}>{e.kind}</Tag>{e.sym && <b className="text-[15px]">{e.sym}</b>}
            <span className="text-xs text-mute">{d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`}</span></div>
          <div className="mute mt-0.5">{e.note}</div>
        </div>
        {!e.auto && e.id && <button className="btn btn-sm self-center" onClick={() => act.event(items.get(e.id!) as never)}>Edit</button>}
      </div>
    );
  })}</div>;
}

const ScoreLink = () => <Link href="/scorecard" className="mt-4 inline-block text-sm font-semibold text-brand">How past calls turned out →</Link>;

function Calls({ list, date }: { list?: Advice["actions"]; date: string }) {
  if (!list?.length) return null;
  return <div data-tour="calls" className="scroll-mt-20"><p className="eyebrow mt-5 mb-2">Calls</p><div className="grid gap-2">{list.map((x, i) => (
    <div key={i} className="flex items-start gap-3 rounded-2xl bg-panel p-3">
      <SymBadge sym={x.sym} size="size-9" />
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b>{x.sym}</b><Tag tone={CALL_TONE[x.call]}>{x.call}</Tag></div><p className="mt-0.5 text-sm text-mute">{x.reason}</p>
        {(x.call === "Buy" || x.call === "Add") && <RelockNote sym={x.sym} />}
        {x.call !== "Hold" && <Decide src="call" sym={x.sym} call={x.call} recDate={x.since || date} />}</div>
    </div>))}</div></div>;
}

export function PlanSection() {
  const { items } = useDesk();
  const act = useActions();
  const P = plan(items);
  if (!P) return null;
  const chk = items.get("advice_latest") as Advice | undefined;
  const list = P.items || [];
  const amt = (i: (typeof list)[number]) => (i.qty || 0) * (i.entryHigh || 0);
  const tot = list.reduce((a, i) => a + amt(i), 0), budget = P.budget || tot || 1;
  return (
    <div className="mb-7 grid gap-5 md:mb-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section className="panel">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div><p className="eyebrow mb-1">Your plan · {P.horizon}</p><h2 className="text-[22px] md:text-[26px]">The plan</h2></div>
          <div className="text-right"><span className="num text-lg">{inr(tot)} <span className="text-sm font-medium text-mute">of {inr(P.budget || 0)} planned</span></span>
            {(() => { const tc = tradeCount(items); return tc.cap ? <a href="/trades" className={`block text-xs font-semibold ${tc.left <= 5 ? "text-hot" : "text-mute"}`}>{tc.left} of {tc.cap} trades left · {tc.label}</a> : null; })()}</div>
        </div>
        <p className="mt-2 text-[15px] text-mute">{P.vision}</p>
        <div className="mt-4 flex h-3 gap-1 overflow-hidden rounded-full" aria-label="How the budget is split">
          {list.map((i, k) => <i key={i.sym} className="block origin-left animate-grow rounded-full" style={{ width: `${amt(i) / budget * 100}%`, background: symHue(i.sym), animationDelay: `${k * 90}ms` }} title={`${i.sym} ${inr(amt(i))}`} />)}
          <i className="block flex-1 rounded-full bg-panel2" />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
          {list.map((i) => <span key={i.sym} className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: symHue(i.sym) }} />{i.sym} {Math.round(amt(i) / budget * 100)}%</span>)}
        </div>
        <div className="stagger mt-5 grid gap-3">
          {list.map((i) => {
            const b = planBought(items, i.sym), done = b >= i.qty;
            return (
              <div key={i.sym} className={cx("rounded-2xl border border-line p-3.5 transition-colors", done ? "bg-okbg/40" : "bg-panel2/60")}>
                <div className="flex items-center gap-3">
                  <SymBadge sym={i.sym} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b className="font-display text-lg">{i.sym}</b>
                      <Tag dot tone={done ? "ok" : i.status === "Wait for dip" ? "warn" : "brand"}>{done ? "Bought" : b ? `${b}/${i.qty} bought` : i.status || "Buy now"}</Tag>
                    </div>
                    <p className="text-xs text-mute">{i.hold}</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div className="rounded-xl bg-panel px-2.5 py-2"><span className="block text-[11px] text-mute">Buy</span><b className="num">{i.qty} {i.unit || "sh"}</b></div>
                  <div className="rounded-xl bg-panel px-2.5 py-2"><span className="block text-[11px] text-mute">Entry ₹</span><b className="num whitespace-nowrap text-[13px] sm:text-base">{i.entryLow}–{i.entryHigh}</b></div>
                  <div className="rounded-xl bg-panel px-2.5 py-2"><span className="block text-[11px] text-mute">Target ₹</span><b className="num">{i.target ?? "–"}</b></div>
                </div>
                {i.thesis && <p className="mt-2.5 text-[13px] text-mute">{i.thesis}</p>}
                {!done && <RelockNote sym={i.sym} />}
                {!done && <button className="btn btn-sm btn-pri mt-3" onClick={() => act.fromPlan(i)}>Start buy →</button>}
              </div>
            );
          })}
        </div>
        {!!P.changes?.length && <details className="group mt-4" open={P.changes[P.changes.length - 1].date >= today()}>
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand"><span className="transition-transform group-open:rotate-90">›</span>Plan updates ({P.changes.length})</summary>
          <ol className="mt-2 grid gap-2 border-l-2 border-line pl-4">{[...P.changes].reverse().map((ch, k) => (
            <li key={k} className="relative text-sm"><i className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-panel bg-brand" />
              <span className="text-mute">{fd(ch.date)}{ch.added ? ` · +${inr(ch.added)}` : ""}</span><br />{ch.text}</li>))}</ol>
        </details>}
        <p className="mt-4 text-xs text-mute">Entry ranges are where buying makes sense; if the price is above the range, wait. &quot;Review&quot; is the price where we re-check the thesis, not an automatic sell: the lock means you can&apos;t sell for 60 days anyway.</p>
      </section>

      <section className="relative self-start overflow-hidden rounded-3xl border border-brand/25 bg-brandsoft p-4 shadow-card md:p-5">
        <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-brand/20 blur-3xl" />
        <p className="eyebrow mb-1">Weekly check by Claude</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[22px] md:text-[26px]">Plan check</h2>
          {chk?.onTrack != null && (
            <span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold", chk.onTrack ? "bg-okbg text-ok" : "bg-hotsoft text-hot")}>
              <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-current" /></span>
              {chk.onTrack ? "On track" : "Needs attention"}
            </span>
          )}
        </div>
        {chk ? <>
          <p className="mute mt-1">{fd(chk.date)}</p>
          <p className="mt-3 text-[15px]">{chk.outlook}</p>
          {!!chk.reminders?.length && <><p className="eyebrow mt-5 mb-2">To do</p><ul className="grid gap-2">{chk.reminders.map((r, i) => (
            <li key={i} className="flex gap-2.5 text-[15px]"><span className="mt-0.5 grid size-5 flex-none place-items-center rounded-full bg-brand text-[11px] font-bold text-onbrand">{i + 1}</span>{r}</li>))}</ul></>}
          <Calls list={chk.actions} date={chk.date} />
          <Sources list={chk.sources} />
        </> : <p className="mt-2">No check yet.</p>}
        {chk && <ScoreLink />}
        <p className="mt-4 text-xs text-mute">Full check every Friday at 8 PM so you have the weekend to decide; weekday mornings keep it current and Monday catches anything new from the weekend. It only changes the plan when something material happens. Accept or reject each call: Claude reads your answers on the next run. Analysis, not a guarantee: you decide and pre-clear.</p>
      </section>
    </div>
  );
}

export function BriefSection() {
  const { items } = useDesk();
  const b = items.get("brief_latest") as Brief | undefined;
  return (
    <Section title="Market brief" eyebrow={b ? `${fd(b.date)}${b.date < today() ? " · earlier day" : " · today"}` : "Every weekday"}>
      <div className="panel">
        {b ? <>
          {b.headline && <p className="mb-3 font-display text-lg font-semibold leading-snug">{b.headline}</p>}
          <ul className="grid gap-2">{(b.points || []).map((x, i) => <li key={i} className="flex gap-2.5 text-[15px]"><span className="mt-2 size-1.5 flex-none rounded-full bg-accent" />{x}</li>)}</ul>
          {!!b.watch?.length && <><p className="eyebrow mt-5 mb-2">For your stocks</p><div className="grid gap-2">{b.watch.map((x, i) => (
            <div key={i} className="flex items-start gap-3 rounded-2xl bg-panel2 p-3">{x.sym && <SymBadge sym={x.sym} size="size-8" />}<p className="text-sm"><b>{x.sym}</b> {x.note}</p></div>))}</div></>}
          <Sources list={b.sources} />
        </> : <Empty icon="☀">Claude writes a short brief here every weekday morning before the market opens.</Empty>}
      </div>
    </Section>
  );
}

export function CapitalCard() {
  const { items } = useDesk();
  const act = useActions();
  const c = capitalInfo(items);
  const plus = <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>;
  if (!c.total && !c.entries.length && c.actual == null) return (
    <Section title="Capital" eyebrow="Money for investing">
      <Empty icon="₹">Tell the desk how much you&apos;re investing. <button className="btn btn-sm btn-pri ml-2" onClick={() => act.money()}>Add money</button></Empty>
    </Section>
  );
  const parts = [
    { k: "Invested", v: c.invested, bar: "bg-gradient-to-r from-brand to-brand2", dot: "bg-brand" },
    { k: "Planned to buy", v: c.planned, bar: "bg-[#38bdf8]", dot: "bg-[#38bdf8]" },
    { k: "New, not in plan yet", v: c.waiting, bar: "bg-[repeating-linear-gradient(45deg,var(--accent)_0_6px,color-mix(in_oklab,var(--accent)_55%,transparent)_6px_12px)]", dot: "bg-accent" },
    { k: "Set aside to withdraw", v: c.reserved, bar: "bg-[repeating-linear-gradient(45deg,var(--hot)_0_6px,color-mix(in_oklab,var(--hot)_55%,transparent)_6px_12px)]", dot: "bg-hot" },
    { k: "Spare cash", v: c.spare, bar: "bg-ok", dot: "bg-ok" },
  ];
  const segs = parts.filter((x) => x.v > 0.5);
  const denom = segs.reduce((a, x) => a + x.v, 0) || 1;
  const recent = [...c.entries].reverse();
  return (
    <section className="panel mb-7 md:mb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">{c.actual != null ? "Actual capital · Zerodha" : "Capital for investing"}</p>
          <p className="num text-[34px] leading-none md:text-[40px]">{inr(c.actual ?? c.total)}</p>
          {c.actual != null && <p className="mute mt-1">{inr(c.invested)} invested + {inr(c.zerodhaCash || 0)} idle in Zerodha{c.zerodhaAt ? ` · synced ${new Date(c.zerodhaAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : ""}</p>}
          <p className="mute mt-1">{c.actual != null && c.total ? `Plan built on ${inr(c.total)} · ` : ""}{c.reserved > 0 ? `${inr(c.total - c.reserved)} for the plan · ${inr(c.reserved)} to withdraw` : `${c.entries.length} ${c.entries.length === 1 ? "entry" : "entries"}`}{c.realised ? ` · ${c.realised >= 0 ? "+" : ""}${inr(c.realised)} realised` : ""}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={() => act.withdraw()}>
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden><path d="M5 12h14" /></svg>Take out
          </button>
          <button className="btn btn-pri" onClick={() => act.money()}>{plus}Add money</button>
        </div>
      </div>
      <div className="mt-5 flex h-4 gap-1 overflow-hidden rounded-full bg-panel2">
        {segs.map((x, k) => <i key={x.k} className={cx("block origin-left animate-grow rounded-full", x.bar)} style={{ width: `${x.v / denom * 100}%`, animationDelay: `${k * 90}ms` }} title={`${x.k} ${inr(x.v)}`} />)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-5">
        {parts.filter((x) => x.v > 0.5 || ["Invested", "Planned to buy", "Spare cash"].includes(x.k)).map((x) => (
          <div key={x.k} className="rounded-2xl bg-panel2 px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11.5px] text-mute"><i className={cx("size-2 rounded-full", x.dot)} />{x.k}</span>
            <b className="num text-lg">{inr(x.v)}</b>
          </div>
        ))}
      </div>
      {c.withdrawals.length > 0 && <div className="mt-4 grid gap-2">
        {c.withdrawals.map(({ e, days, needsSelling }) => (
          <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-hot/25 bg-hotsoft/60 px-4 py-3">
            <div className="grid w-14 flex-none overflow-hidden rounded-xl border border-line bg-panel text-center leading-none">
              <span className="bg-hot py-0.5 text-[10px] font-bold uppercase text-white">{e.by ? pd(e.by).toLocaleDateString("en-IN", { month: "short" }) : "—"}</span>
              <span className="num py-1 text-lg">{e.by ? pd(e.by).getDate() : "?"}</span>
            </div>
            <div className="min-w-[10rem] flex-1 text-sm">
              <b className="num text-base">−{inr(e.amount)}</b> {e.note && <span>· {e.note}</span>}
              <p className="text-mute">{days == null ? "" : days < 0 ? `${-days} days overdue` : days === 0 ? "needed today" : `needed in ${days} days`}
                {needsSelling > 0.5 ? ` · about ${inr(needsSelling)} must come from selling` : " · cash covers it"}</p>
            </div>
            <button className="btn btn-sm" onClick={() => act.markWithdrawn(e)}>Mark withdrawn</button>
          </div>
        ))}
      </div>}
      {c.toFund > 0.5 && (
        <div className="mt-4 flex animate-pop items-start gap-3 rounded-2xl border border-[#387ed1]/40 bg-[#387ed1]/10 px-4 py-3 text-sm">
          <span className="mt-0.5 flex-none text-base" aria-hidden>₹</span>
          <p><b>Move {inr(c.toFund)} into Zerodha.</b> The desk has {inr(Math.max(c.cash, c.planned + c.reserved))} not yet invested{c.waiting > 0.5 ? " (including new money you added)" : ""}, but Kite shows only {inr(c.zerodhaCash || 0)} idle. If you already moved it, sync from Kite again.</p>
        </div>
      )}
      {c.waiting > 0.5 && (
        <div className="mt-4 flex animate-pop items-start gap-3 rounded-2xl border border-accent/40 bg-accentsoft px-4 py-3 text-sm">
          <span className="relative mt-1 flex size-2.5 flex-none"><span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-accent" /></span>
          <p><b>{inr(c.waiting)} is waiting to be planned.</b> Claude adds it to the plan on the next run (weekdays 8:47 AM, or Friday 8 PM). Idle cash in Zerodha counts automatically after a Kite sync. The plan check will say what changed.</p>
        </div>
      )}
      {c.gap < -0.5 && (
        <div className="mt-4 flex animate-pop items-start gap-3 rounded-2xl border border-hot/30 bg-hotsoft px-4 py-3 text-sm">
          <span className="relative mt-1 flex size-2.5 flex-none"><span className="absolute inline-flex size-full animate-ping rounded-full bg-hot opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-hot" /></span>
          <p><b>The plan is {inr(-c.gap)} bigger than the money left for it.</b> On the next morning run Claude shrinks the plan to fit, pauses buys that would still be locked on your withdrawal date, and lists any sales you need (only lots past the 60-day lock).</p>
        </div>
      )}
      <details className="group mt-4">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand">
          <span className="transition-transform group-open:rotate-90">›</span>History
        </summary>
        <div className="mt-2 grid gap-1">
          {recent.map((e, k) => {
            const out = e.kind === "withdraw";
            return (
              <div key={e.id || k} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-panel2">
                <span className="min-w-0 flex-1"><b className={cx("num block", out ? "text-hot" : "text-ok")}>{out ? "−" : "+"}{inr(e.amount)}</b>
                  <span className="text-sm">{e.note || (out ? "Withdrawal" : "Added")} <span className="text-mute">· {out ? (e.done ? `withdrawn ${fd(e.doneDate || e.date)}` : `by ${fd(e.by)}`) : fd(e.date)}</span></span></span>
                {e.id && <><button className="btn btn-sm" onClick={() => act.money(e)}>Edit</button><button className="btn btn-sm" onClick={() => act.removeMoney(e)} aria-label="Remove">✕</button></>}
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}

/** Claude's portfolio review for desks without a starter plan (experienced investors). */
export function ReviewSection() {
  const { items } = useDesk();
  const a = items.get("advice_latest") as Advice | undefined;
  const hasProfile = !!items.get("prefs"), hasLots = openLots(items).length > 0;
  if (!a) return (
    <section className="panel mb-7 md:mb-10">
      <p className="eyebrow mb-1">Weekly review by Claude</p>
      <h2 className="text-[22px] md:text-[26px]">Portfolio review</h2>
      <p className="mt-2 text-[15px] text-mute">Every Friday at 8 PM, Claude reviews each holding (hold, add, trim or exit, with the evidence) and suggests what else is worth owning for your profile. To get the first one:</p>
      <ol className="mt-4 grid gap-2.5">
        {[["Fill in your investor profile", "Risk, horizon, sectors you like and avoid.", hasProfile, "/profile"],
          ["Get your holdings on the desk", "Holdings → Sync from Kite, or import your Console tradebook.", hasLots, "/holdings"]].map(([t, d, done, href], i) => (
          <li key={i}><a href={href as string} className={cx("flex items-center gap-3 rounded-2xl border p-3 transition-colors", done ? "border-ok/30 bg-okbg/50" : "border-line hover:border-brand/50")}>
            <span className={cx("grid size-7 flex-none place-items-center rounded-full text-sm font-bold", done ? "bg-ok text-white" : "bg-brand text-onbrand")}>{done ? "✓" : i + 1}</span>
            <span className="flex-1"><b className="block">{t as string}</b><span className="text-sm text-mute">{d as string}</span></span><span className="text-mute">→</span>
          </a></li>
        ))}
      </ol>
    </section>
  );
  return (
    <div className="mb-7 grid gap-5 md:mb-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section className="relative overflow-hidden rounded-3xl border border-brand/25 bg-brandsoft p-4 shadow-card md:p-5">
        <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-brand/20 blur-3xl" />
        <p className="eyebrow mb-1">Weekly review by Claude · {fd(a.date)}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[22px] md:text-[26px]">Portfolio review</h2>
          {a.stance && <Tag tone={a.onTrack === false ? "hot" : "ok"} dot>{a.stance}</Tag>}
        </div>
        <p className="mt-3 text-[15px]">{a.outlook}</p>
        {a.summary?.topRisk && <p className="mt-3 rounded-2xl bg-panel px-3 py-2 text-sm"><b>Biggest risk:</b> {a.summary.topRisk}</p>}
        <Calls list={a.actions?.filter((x) => x.call !== "Hold")} date={a.date} />
        {(() => {
          const holds = (a.actions || []).filter((x) => x.call === "Hold");
          if (!holds.length && !a.rest) return null;
          return <div className="mt-3 rounded-2xl bg-panel px-3 py-2.5 text-sm">
            <p><b>Everything else: hold.</b> {a.rest && <span className="text-mute">{a.rest}</span>}</p>
            {holds.length > 0 && <details className="mt-1.5"><summary className="cursor-pointer text-mute">{holds.length} holdings, no action needed</summary>
              <div className="mt-2 grid gap-1.5">{holds.map((x, i) => <p key={i} className="text-[13px]"><b>{x.sym}</b> <span className="text-mute">{x.reason}</span></p>)}</div></details>}
          </div>;
        })()}
        <ScoreLink />
        <Sources list={a.sources} />
      </section>
      <section className="panel self-start">
        <p className="eyebrow mb-1">For your profile</p>
        <h2 className="text-[22px] md:text-[26px]">Worth a look</h2>
        {a.ideas?.length ? <div className="stagger mt-3 grid gap-2.5">{a.ideas.map((x, i) => (
          <div key={i} className="rounded-2xl border border-line bg-panel2/60 p-3.5">
            <div className="flex items-center gap-3"><SymBadge sym={x.sym} size="size-9" /><b className="flex-1 font-display text-lg">{x.sym}</b>
              {x.entryLow && <span className="num text-sm">₹{x.entryLow}–{x.entryHigh}</span>}</div>
            <p className="mt-2 text-sm text-mute">{x.why}</p>
            {(x.target || x.horizon || x.size) && <p className="mt-1.5 text-xs text-mute">{[x.target && `Target ₹${x.target}`, x.horizon, x.size].filter(Boolean).join(" · ")}</p>}
            <Decide src="newidea" sym={x.sym} call="Buy" recDate={x.since || a.date} />
          </div>))}</div> : <p className="mute mt-2">No new ideas this week.</p>}
        {!!a.themes?.length && <><p className="eyebrow mt-5 mb-2">Themes</p>{a.themes.map((t, i) => <p key={i} className="mb-1.5 text-sm"><b>{t.name}.</b> <span className="text-mute">{t.why}</span></p>)}</>}
        {!!a.reminders?.length && <><p className="eyebrow mt-5 mb-2">To do</p><ul className="grid gap-1.5">{a.reminders.map((r, i) => <li key={i} className="text-sm">• {r}</li>)}</ul></>}
        <p className="mt-4 text-xs text-mute">Analysis, not a guarantee. You make the call.</p>
      </section>
    </div>
  );
}
