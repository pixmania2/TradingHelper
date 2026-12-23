"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useDesk } from "@/lib/store";
import { cfg, needsPreclear, type Items } from "@/lib/domain";
import { addD, addY, diff, fd, fds, inr, pct, pd, SYM, today } from "@/lib/format";
import { demoHistory } from "@/lib/demo";
import { ipoCalendar, ipoEventId, ipoFree, ipoKey, ipoMin, ipoStage, ipoSym, ipoTrade, researchId, SCORE_KEYS, stockCards, type IpoStage, type StockCard } from "@/lib/research";
import type { DeskEvent, Evidence, Ipo, Research } from "@/lib/types";
import { useActions } from "./actions";
import { FormSheet } from "./form";
import { useSheet } from "./sheet";
import { Card, Cards, CALL_TONE, cx, Empty, Section, Sources, SymBadge, Tag } from "./ui";

const SCORE_TONE: Record<string, string> = { Strong: "bg-okbg text-ok", OK: "bg-warnbg text-warn", Weak: "bg-hotsoft text-hot" };
const inDays = (date: string) => { const d = diff(today(), date); return d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`; };
const chip = (on: boolean) => cx("btn btn-sm", on && "border-transparent bg-ink text-bg hover:border-transparent");
const Box = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="rounded-xl bg-panel2 px-2.5 py-2"><span className="block text-[11px] text-mute">{label}</span><b className="num block text-[15px]">{children}</b></div>
);
const Head = ({ children }: { children: ReactNode }) => <p className="eyebrow mt-5 mb-2">{children}</p>;

function Scores({ e, notes }: { e: Evidence; notes?: boolean }) {
  if (notes) return <div className="grid gap-2">{SCORE_KEYS.map(([k, label]) => e.scores?.[k] && (
    <div key={k} className="flex items-start gap-3 rounded-2xl bg-panel2 p-3 text-sm">
      <span className={cx("w-16 flex-none rounded-lg py-0.5 text-center text-[12.5px] font-bold", SCORE_TONE[e.scores[k]!.score || ""] || "bg-panel text-mute")}>{e.scores[k]!.score || "–"}</span>
      <p><b>{label}.</b> <span className="text-mute">{e.scores[k]!.note}</span></p>
    </div>))}</div>;
  return <div className="grid grid-cols-4 gap-1.5">{SCORE_KEYS.map(([k, label]) => {
    const s = e.scores?.[k]?.score;
    return <div key={k} className={cx("rounded-xl px-1 py-1.5 text-center", SCORE_TONE[s || ""] || "bg-panel2 text-mute")}>
      <b className="block text-[13px] leading-tight">{s || "–"}</b><span className="block text-[10.5px] leading-tight">{label.replace(" view", "")}</span></div>;
  })}</div>;
}

/** Numbers, analyst view, risks and method behind a call. */
function EvidenceView({ e }: { e: Evidence }) {
  const m = e.market;
  return <>
    {e.scores && <><Head>Scores</Head><Scores e={e} notes /></>}
    {!!e.fundamentals?.length && <><Head>Key numbers</Head>
      <dl className="grid gap-x-5 text-sm">{e.fundamentals.map((f, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-line py-2 last:border-0">
          <dt className="text-mute">{f.label}</dt><dd><b className="font-semibold">{f.value}</b>{(f.period || f.source) && <span className="block text-xs text-mute">{[f.period, f.source].filter(Boolean).join(" · ")}</span>}</dd>
        </div>))}</dl></>}
    {m && (m.consensus || m.avgTarget || !!m.recent?.length) && <><Head>What analysts say</Head>
      <div className="grid gap-1.5 text-sm">
        {m.consensus && <p>{m.consensus}</p>}
        {m.avgTarget && <p><span className="text-mute">Average target:</span> {m.avgTarget}</p>}
        {m.upside && <p><span className="text-mute">Upside:</span> {m.upside}</p>}
        {!!m.recent?.length && <p><span className="text-mute">Recent:</span> {m.recent.join("; ")}</p>}
      </div></>}
    {(!!e.risks?.length || e.breaks) && <><Head>Risks</Head>
      <ul className="grid gap-1.5 text-sm">{e.risks?.map((r, i) => <li key={i} className="flex gap-2.5"><span className="mt-2 size-1.5 flex-none rounded-full bg-hot" />{r}</li>)}</ul>
      {e.breaks && <p className="mt-2 rounded-2xl bg-hotsoft/60 px-3 py-2 text-sm"><b>What would change the view:</b> {e.breaks}</p>}</>}
    {e.method && (e.method.target || e.method.review || e.method.size) && <><Head>How the levels were set</Head>
      <div className="grid gap-1.5 text-sm">{([["Target", e.method.target], ["Review", e.method.review], ["Size", e.method.size]] as const).map(([k, v]) => v && <p key={k}><b>{k}.</b> <span className="text-mute">{v}</span></p>)}</div></>}
    <Sources list={e.sources} />
  </>;
}

/** One year of closing prices with the desk's own levels drawn on it. */
function YearChart({ sym, levels }: { sym: string; levels: StockCard["levels"] }) {
  const { demo, items } = useDesk();
  const [pts, setPts] = useState<[string, number][] | null | undefined>(undefined);
  useEffect(() => {
    const from = addY(today(), -1);
    if (demo) { setPts(demoHistory([...items.values()], from)[sym] || null); return; }
    let live = true;
    fetch(`/api/market/history?syms=${encodeURIComponent(sym)}&from=${from}`).then((r) => (r.ok ? r.json() : null))
      .then((j) => live && setPts(j?.series?.[sym] || null)).catch(() => live && setPts(null));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sym, demo]);
  if (pts === undefined) return <div className="skeleton mt-4 h-36 rounded-2xl" />;
  if (!pts || pts.length < 2) return <p className="mute mt-4">No daily prices found for {sym}.</p>;
  const W = 520, H = 150, R = 74, v = pts.map((p) => p[1]), min = Math.min(...v), max = Math.max(...v), last = v[v.length - 1];
  // Far-off levels are listed below the chart anyway; leaving them out keeps the price line readable.
  const all: [string, number, string][] = [["Target", levels?.target || 0, "var(--ok)"], ["Entry", levels?.high || 0, "var(--brand)"], ["Review", levels?.review || 0, "var(--hot)"]];
  const lines = all.filter((l) => l[1] > min * 0.8 && l[1] < max * 1.25);
  const lo = Math.min(min, ...lines.map((l) => l[1])), hi = Math.max(max, ...lines.map((l) => l[1])), span = hi - lo || 1;
  const x = (i: number) => (i / (v.length - 1)) * (W - R), y = (n: number) => 10 + (1 - (n - lo) / span) * (H - 20);
  // Keep labels at least 13px apart so close levels don't overlap.
  let prev = -Infinity;
  const labels = [...lines].sort((a, b) => b[1] - a[1]).map((l) => { prev = Math.max(y(l[1]) + 4, prev + 13); return { l, ty: prev }; });
  return <div className="mt-4">
    <svg viewBox={`0 0 ${W} ${H + 8}`} className="w-full" role="img" aria-label={`${sym} closing price over one year, from ${inr(v[0])} to ${inr(last)}`}>
      {labels.map(({ l: [k, n, c], ty }) => <g key={k}><line x1={0} x2={W - R} y1={y(n)} y2={y(n)} stroke={c} strokeWidth="1.5" strokeDasharray="5 4" /><text x={W - R + 6} y={ty} fontSize="12" fontWeight="600" fill={c}>{k} {Math.round(n)}</text></g>)}
      <path d={v.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join("")} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(v.length - 1)} cy={y(last)} r="4" fill="var(--ink)" stroke="var(--panel)" strokeWidth="2" />
    </svg>
    <p className="text-xs text-mute">One year: {pct((last / v[0] - 1) * 100)} · low {inr(min)} · high {inr(max)}{demo ? " · made-up prices" : ""}</p>
  </div>;
}

const ask = (items: Items, sym: string, patch: Partial<Research>) =>
  ({ ...(items.get(researchId(sym)) || {}), id: researchId(sym), type: "research", sym, ...patch }) as Research;

/** Reads the card fresh from the desk, so buttons inside the open sheet update it. */
function StockSheet({ sym }: { sym: string }) {
  const { items, put, del } = useDesk();
  const { close } = useSheet();
  const c = useMemo(() => stockCards(items).find((x) => x.sym === sym), [items, sym]);
  if (!c) return <p className="mute">{sym} is no longer on your desk.</p>;
  const r = c.row, L = c.levels, unfollow = c.roles.length === 1 && c.roles[0] === "Following";
  return <div>
    <div className="flex flex-wrap items-center gap-1.5">{c.roles.map((x) => <Tag key={x}>{x}</Tag>)}{c.call && <Tag dot tone={CALL_TONE[c.call]}>{c.call}</Tag>}{c.stale && <Tag tone="warn">Checked over 4 weeks ago</Tag>}</div>
    {(r?.name || r?.sector) && <p className="mute mt-2">{[r.name, r.sector].filter(Boolean).join(" · ")}</p>}
    {r?.about && <p className="mt-2 text-[15px]">{r.about}</p>}
    {c.why && <p className="mt-2 rounded-2xl bg-brandsoft/60 px-3 py-2 text-sm">{c.why}</p>}
    <YearChart sym={sym} levels={L} />
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {c.ltp != null && <Box label="Last price">{inr(c.ltp, 1)}</Box>}
      {c.pos && <Box label={`You hold ${c.pos.qty}`}>{inr(c.pos.avg, 1)} <span className={cx("text-xs", (c.pos.pnlPct ?? 0) >= 0 ? "text-ok" : "text-hot")}>{c.pos.pnlPct != null && pct(c.pos.pnlPct)}</span></Box>}
      {L?.high && <Box label="Entry">{L.low ? `₹${L.low}–${L.high}` : inr(L.high)}</Box>}
      {L?.target && <Box label="Target">{inr(L.target)}</Box>}
      {L?.review && <Box label="Review level">{inr(L.review)}</Box>}
    </div>
    {(c.results || r?.last?.text || !!r?.watchFor?.length) && <><Head>Results</Head>
      <div className="grid gap-1.5 text-sm">
        {c.results && <p><b>{fd(c.results.date)}</b> <span className="text-mute">({inDays(c.results.date)}{c.results.confirmed ? "" : ", not confirmed"})</span></p>}
        {r?.last?.text && <p><b>Last time{r.last.period ? `, ${r.last.period}` : ""}.</b> <span className="text-mute">{r.last.text}</span></p>}
        {!!r?.watchFor?.length && <p><b>Watch for.</b> <span className="text-mute">{r.watchFor.join("; ")}</span></p>}
      </div></>}
    {c.evidence ? <EvidenceView e={c.evidence} /> : <div className="mt-5"><Empty icon="🔬">{c.asked ? "Claude writes this card on its next run." : "No research on this one yet. Ask for a card and Claude writes it on its next run."}</Empty></div>}
    {c.asOf && <p className="mt-4 text-xs text-mute">Checked {fd(c.asOf)}. Analysis, not a guarantee. You make the call.</p>}
    <div className="mt-4 flex flex-wrap gap-2">
      <button className={c.asked ? "btn" : "btn btn-pri"} onClick={() => put(ask(items, sym, { ask: !c.asked }))}>{c.asked ? "✓ Asked · undo" : c.evidence ? "Ask for a fresh check" : "Ask for a card"}</button>
      {unfollow && <button className="btn" onClick={() => { del(researchId(sym)); close(); }}>Stop following</button>}
      <a className="btn" href={`https://www.screener.in/company/${encodeURIComponent(sym)}/`} target="_blank" rel="noopener noreferrer">Screener ↗</a>
    </div>
  </div>;
}

function StockTile({ c, onOpen }: { c: StockCard; onOpen: () => void }) {
  const m = c.evidence?.market;
  return <Card>
    <div className="flex items-center gap-3"><SymBadge sym={c.sym} />
      <div className="min-w-0 flex-1"><h3 className="truncate text-lg">{c.sym}</h3><p className="truncate text-xs text-mute">{c.row?.sector ? `${c.row.sector} · ` : ""}{c.roles.join(", ")}</p></div>
      <div className="text-right">{c.ltp != null && <b className="num block">{inr(c.ltp, 1)}</b>}{c.dayPct != null && <span className={cx("text-xs font-semibold", c.dayPct >= 0 ? "text-ok" : "text-hot")}>{pct(c.dayPct)}</span>}</div>
    </div>
    {c.evidence && <Scores e={c.evidence} />}
    {m?.consensus && <p className="line-clamp-2 text-sm"><span className="text-mute">Analysts:</span> {m.consensus}</p>}
    {m?.avgTarget && <p className="line-clamp-2 text-sm"><span className="text-mute">Average target:</span> {m.avgTarget}</p>}
    {c.results && <p className="text-sm"><span className="text-mute">Results:</span> <b>{fds(c.results.date)}</b> <span className="text-mute">· {inDays(c.results.date)}{c.results.confirmed ? "" : ", not confirmed"}</span></p>}
    <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
      {c.call && <Tag dot tone={CALL_TONE[c.call]}>{c.call}</Tag>}
      {c.asked ? <Tag tone="warn">In the next run</Tag> : c.stale && <Tag tone="warn">Over 4 weeks old</Tag>}
      <button className="btn btn-sm ml-auto" aria-label={`Open the ${c.sym} card`} onClick={onOpen}>Open card</button>
    </div>
  </Card>;
}

const FILTERS = ["All", "Holdings", "Plan and ideas", "Following"] as const;
export function ResearchCards() {
  const { items, put, flash } = useDesk();
  const { open } = useSheet();
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");
  const list = useMemo(() => stockCards(items), [items]);
  const inFilter = (c: StockCard, k: (typeof FILTERS)[number]) => k === "All" || (k === "Holdings" ? c.roles.includes("Holding") : k === "Following" ? c.roles.includes("Following") : c.roles.some((r) => r === "Plan" || r === "Idea" || r === "Suggested"));
  const shown = list.filter((c) => inFilter(c, f) && (!q || c.sym.includes(SYM(q)) || (c.row?.name || "").toLowerCase().includes(q.trim().toLowerCase())));
  const ready = shown.filter((c) => c.evidence), bare = shown.filter((c) => !c.evidence);
  const show = (sym: string) => open(sym, <StockSheet sym={sym} />);
  const follow = () => open("Follow a stock", <FormSheet
    intro={<p className="mute mb-3">Claude writes a research card for it on its next run and keeps it up to date.</p>}
    fields={[{ k: "sym", label: "NSE symbol", ph: "e.g. TITAN", wide: true }]}
    onSave={(v) => {
      const sym = SYM(String(v.sym || ""));
      if (!/^[A-Z0-9&_-]{1,20}$/.test(sym)) return "Add an NSE symbol, such as TITAN.";
      void put(ask(items, sym, { follow: true, ask: true })); setF("All"); setQ(""); flash(`${sym} added. Its card comes with the next run.`);
    }} />);
  return <Section eyebrow={`${list.length} stocks on your desk`} title="Research cards" action={<button className="btn btn-pri" onClick={follow}>Follow a stock</button>}>
    {list.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-2">
      {FILTERS.filter((k) => k === "All" || list.some((c) => inFilter(c, k))).map((k) => <button key={k} className={chip(f === k)} aria-pressed={f === k} onClick={() => setF(k)}>{k}</button>)}
      {list.length > 8 && <input className="w-full sm:ml-auto sm:w-52" type="search" aria-label="Find a stock" placeholder="Find a stock" value={q} onChange={(e) => setQ(e.target.value)} />}
    </div>}
    {ready.length > 0 && <Cards min={300}>{ready.map((c) => <StockTile key={c.sym} c={c} onOpen={() => show(c.sym)} />)}</Cards>}
    {!shown.length && <Empty icon="🔬">{list.length ? "Nothing matches." : "Follow a stock, add an idea or record a buy, and its research card shows up here."}</Empty>}
    {bare.length > 0 && <div className={cx("panel", ready.length > 0 && "mt-4")}>
      <b>{bare.length} without a card yet</b>
      <p className="mute mb-3">Tap one to see its price and ask Claude for a card.</p>
      <div className="flex flex-wrap gap-2">{bare.map((c) => <button key={c.sym} className="btn btn-sm" onClick={() => show(c.sym)}>{c.sym}{c.asked && <span className="text-warn">· asked</span>}</button>)}</div>
    </div>}
  </Section>;
}

const STAGE_TONE: Record<IpoStage, string> = { "Open now": "ok", "Opening soon": "brand", "Closed, not listed yet": "warn", Listed: "" };
const DAYS = 21;

/** Three weeks of IPO windows as bars: open to close, then a dot on the listing day. */
function IpoTimeline({ list }: { list: Ipo[] }) {
  const t = today(), start = addD(t, -4), days = Array.from({ length: DAYS }, (_, i) => addD(start, i));
  const rows = list.filter((i) => i.open && i.close && i.open <= days[DAYS - 1] && (i.list || i.close) >= start);
  if (!rows.length) return null;
  const at = (d: string) => (diff(start, d) / DAYS) * 100, cell = 100 / DAYS;
  // Names sit beside the bars on wide screens and above them on phones, never on top of the grid.
  const row = "grid gap-x-5 gap-y-1.5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center";
  return <div className="panel mb-6">
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-mute">
      <span className="flex items-center gap-1.5"><i className="h-2.5 w-5 rounded-full bg-brand" />Open for bids</span>
      <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-accent" />Listing day</span>
      <span className="flex items-center gap-1.5"><i className="h-3 w-2.5 rounded-sm bg-hot/35" />Today</span>
    </div>
    <div className={row}>
      <span className="hidden md:block" />
      <div className="relative mb-2 h-5 text-[11px] text-mute md:mb-0">{days.map((d, i) => i % 4 === 0 && i < DAYS - 2 && (
        <span key={d} className={cx("absolute -translate-x-1/2 whitespace-nowrap", i === 0 && "translate-x-0", d === t && "font-bold text-hot")} style={{ left: `${i === 0 ? 0 : at(d) + cell / 2}%` }}>{d === t ? "Today" : fds(d)}</span>))}</div>
    </div>
    <div className="grid gap-4 md:gap-2.5">{rows.map((i) => {
      const a = Math.max(0, at(i.open!)), b = Math.min(100, at(i.close!) + cell), lists = i.list && i.list >= start && i.list <= days[DAYS - 1] ? i.list : null;
      return <div key={ipoKey(i)} className={row}>
        <div className="flex items-baseline justify-between gap-3 md:block">
          <p className="truncate text-sm font-semibold">{i.name}</p>
          <p className="flex-none text-[12px] text-mute">{fds(i.open)} to {fds(i.close)}</p>
        </div>
        <div className="relative h-6 overflow-hidden rounded-lg bg-panel2 md:h-8" role="img" aria-label={`Open ${fd(i.open)} to ${fd(i.close)}${i.list ? `, lists ${fd(i.list)}` : ""}`}>
          {days.map((d) => [0, 6].includes(pd(d).getDay()) && <i key={d} className="absolute inset-y-0 bg-line/60" style={{ left: `${at(d)}%`, width: `${cell}%` }} />)}
          <i className="absolute inset-y-0 bg-hot/35" style={{ left: `${at(t)}%`, width: `${cell}%` }} />
          {b > 0 && <i className="absolute inset-y-1.5 rounded-full bg-brand md:inset-y-2" style={{ left: `${a}%`, width: `${b - a}%` }} />}
          {lists && <i className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${at(lists) + cell / 2}%` }} />}
        </div>
      </div>;
    })}</div>
  </div>;
}

function IpoCard({ i }: { i: Ipo }) {
  const { items, put, del, flash } = useDesk();
  const { open } = useSheet();
  const act = useActions();
  const st = ipoStage(i), min = ipoMin(i), planned = ipoTrade(items, i), free = ipoFree(items, i), hold = cfg(items).holdDays, pre = needsPreclear(items);
  const remind = items.get(ipoEventId(i)), biddable = st === "Open now" || st === "Opening soon", t = today();
  const steps = ([["Opens", i.open], ["Closes", i.close], ["Allotment", i.allot], ["Lists", i.list]] as const);
  const details = () => open(i.name, <div>
    {i.about && <p className="text-[15px]">{i.about}</p>}
    {i.why && <p className="mt-2 rounded-2xl bg-brandsoft/60 px-3 py-2 text-sm">{i.verdict && <b>{i.verdict}. </b>}{i.why}</p>}
    {i.evidence ? <EvidenceView e={i.evidence} /> : null}
    <Sources list={i.sources} />
    <p className="mt-4 text-xs text-mute">Read the prospectus before you apply. Grey market prices are left out on purpose: they are unofficial and easy to move.</p>
  </div>);
  return <Card>
    <div className="flex items-start gap-3"><SymBadge sym={ipoSym(i)} />
      <div className="min-w-0 flex-1"><h3 className="text-lg">{i.name}</h3><div className="mt-1 flex flex-wrap gap-1">{i.board && <Tag tone={i.board === "SME" ? "warn" : undefined}>{i.board}</Tag>}
        {st === "Open now" && i.close === t && <Tag tone="hot">Last day</Tag>}{planned && <Tag tone="ok" dot>{planned.status === "Executed" ? "Allotted" : "Application planned"}</Tag>}</div></div>
      {i.verdict && <Tag dot tone={CALL_TONE[i.verdict]}>{i.verdict}</Tag>}
    </div>
    {i.about && <p className="line-clamp-3 text-sm text-mute">{i.about}</p>}
    {i.open || i.close || i.allot || i.list ? <ol className="grid grid-cols-4 gap-1 text-center text-[12px]">{steps.map(([k, d]) => {
      const done = d ? d <= t : k === "Opens" ? st !== "Opening soon" : k === "Closes" && (st === "Listed" || st === "Closed, not listed yet");
      return <li key={k}><i className={cx("mx-auto mb-1.5 block h-1.5 rounded-full", done ? "bg-brand" : "bg-panel2")} /><span className="block text-mute">{k}</span><b className="block">{d ? fds(d) : "–"}</b></li>;
    })}</ol> : <p className="text-sm"><b>Dates not announced.</b> {i.when && <span className="text-mute">{i.when}</span>}</p>}
    <div className="grid grid-cols-3 gap-2">
      <Box label="Price band">{i.priceHigh ? (i.priceLow && i.priceLow !== i.priceHigh ? `₹${i.priceLow}–${i.priceHigh}` : inr(i.priceHigh)) : "–"}</Box>
      <Box label="Smallest bid">{min.amount ? <>{inr(min.amount)}<span className="block text-xs font-medium text-mute">{min.shares.toLocaleString("en-IN")} shares</span></> : "–"}</Box>
      {i.sizeCr != null && <Box label="Issue size">₹{i.sizeCr.toLocaleString("en-IN")} cr</Box>}
    </div>
    {i.ofsPct != null && <p className="text-sm text-mute">{i.ofsPct === 0 ? "All new shares: the money goes to the company." : i.ofsPct === 100 ? "All of it is existing owners selling: no money goes to the company." : `${i.ofsPct}% is existing owners selling; the rest goes to the company.`}</p>}
    {i.subscribed && <p className="text-sm"><span className="text-mute">Bids so far:</span> {i.subscribed}</p>}
    {st === "Listed" && i.result?.pct != null && <p className="text-sm"><span className="text-mute">First-day close:</span> {inr(i.result.price, 1)} <b className={i.result.pct >= 0 ? "text-ok" : "text-hot"}>{pct(i.result.pct)}</b> <span className="text-mute">vs issue price</span></p>}
    {i.why && <p className="line-clamp-4 text-sm">{i.why}</p>}
    {biddable && (pre || free) && <p className="rounded-xl bg-panel2 px-3 py-2 text-[13px] text-mute">{pre && "Pre-clear before you bid. "}{free && `Shares you're allotted stay locked for ${hold} days, until ${fd(free)}.`}</p>}
    <div className="mt-auto flex flex-wrap gap-2">
      {biddable && (i.open || i.close) && !planned && <button className={cx("btn btn-sm", i.verdict === "Apply" && "btn-pri")} onClick={() => act.trade({ sym: ipoSym(i), side: "Apply IPO", kind: "IPO", qty: min.shares || null, price: i.priceHigh ?? null, status: "Planned", note: `IPO${i.open ? `, open ${fds(i.open)} to ${fds(i.close)}` : ""}` })}>Plan application</button>}
      {biddable && i.close && <button className="btn btn-sm" onClick={() => {
        if (remind) { void del(ipoEventId(i)); return; }
        void put({ id: ipoEventId(i), type: "event", date: i.close!, sym: ipoSym(i), kind: "IPO closes", note: `Last day to bid for ${i.name}` } as DeskEvent); flash(`${i.name} added to Upcoming.`);
      }}>{remind ? "✓ In Upcoming" : "Add to Upcoming"}</button>}
      {(i.evidence || !!i.sources?.length) && <button className="btn btn-sm" aria-label={`Details of ${i.name}`} onClick={details}>Details</button>}
    </div>
  </Card>;
}

export function IpoCalendar() {
  const { items } = useDesk();
  const [board, setBoard] = useState<"All" | "Mainboard" | "SME">("All");
  const cal = useMemo(() => ipoCalendar(items), [items]);
  const ok = (i: Ipo) => board === "All" || (i.board || "Mainboard") === board;
  const groups = cal.groups.map((g) => ({ ...g, list: g.list.filter(ok) })).filter((g) => g.list.length);
  return <Section eyebrow={cal.row ? `Checked ${fd(cal.row.date)}` : "New issues"} title="IPO calendar"
    action={cal.list.some((i) => i.board === "SME") && <div className="flex gap-2">{(["All", "Mainboard", "SME"] as const).map((b) => <button key={b} className={chip(board === b)} aria-pressed={board === b} onClick={() => setBoard(b)}>{b}</button>)}</div>}>
    {cal.row?.note && <p className="mute mb-3">{cal.row.note}</p>}
    <IpoTimeline list={cal.list.filter(ok)} />
    {groups.map((g) => <div key={g.stage} className="mb-6 last:mb-0">
      <h3 className="mb-3 flex items-center gap-2 text-lg">{g.stage}<Tag tone={STAGE_TONE[g.stage]}>{g.list.length}</Tag></h3>
      <Cards min={310}>{g.list.map((i) => <IpoCard key={ipoKey(i)} i={i} />)}</Cards>
    </div>)}
    {!groups.length && <Empty icon="🔔">{cal.row ? "No IPOs to show right now." : "Claude fills this in on the next run, with dates, price bands and a view on each main issue."}</Empty>}
  </Section>;
}
