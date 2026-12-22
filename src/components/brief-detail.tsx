"use client";
import { useDesk } from "@/lib/store";
import { diff, fd, inr, pct, today } from "@/lib/format";
import type { Brief } from "@/lib/types";
import { cx, Section } from "./ui";

const tone = (v?: number) => (v == null ? "text-mute" : v >= 0 ? "text-ok" : "text-hot");
const crore = (v: number) => `${v >= 0 ? "+" : "−"}${inr(Math.abs(v))} cr`;

/** The longer market brief: indices, sectors, who is buying, and the dates ahead. Shown only when a run wrote it. */
export function BriefDetailSection() {
  const { items } = useDesk();
  const b = items.get("brief_latest") as Brief | undefined, d = b?.detail;
  if (!b || !d) return null;
  const sectors = [...(d.sectors || [])].sort((a, z) => (z.pct ?? 0) - (a.pct ?? 0)), max = Math.max(1, ...sectors.map((s) => Math.abs(s.pct ?? 0)));
  const agenda = (d.agenda || []).filter((a) => a.date >= today()).sort((a, z) => a.date.localeCompare(z.date));
  const flows = d.flows && (d.flows.fii != null || d.flows.dii != null) ? d.flows : null;
  if (!d.indices?.length && !sectors.length && !flows && !agenda.length) return null;
  return <Section eyebrow={fd(b.date)} title="Market in detail">
    <div className="grid gap-4 lg:grid-cols-2">
      {!!d.indices?.length && <div className="panel"><p className="eyebrow mb-3">Indices</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{d.indices.map((i) => <div key={i.name} className="rounded-2xl bg-panel2 px-3 py-2.5"><span className="block truncate text-[12px] text-mute">{i.name}</span>
          <b className="num block text-lg">{i.close?.toLocaleString("en-IN") ?? "–"}</b><span className={cx("text-[13px] font-semibold", tone(i.pct))}>{pct(i.pct)}</span></div>)}</div></div>}
      {sectors.length > 0 && <div className="panel"><p className="eyebrow mb-3">Sectors</p>
        <div className="grid gap-2.5">{sectors.map((s) => <div key={s.name} className="text-sm">
          <div className="flex items-center gap-3"><b className="w-24 flex-none truncate">{s.name}</b>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-panel2"><i className={cx("block h-full rounded-full", (s.pct ?? 0) >= 0 ? "bg-ok" : "bg-hot")} style={{ width: `${(Math.abs(s.pct ?? 0) / max) * 100}%` }} /></span>
            <span className={cx("num w-14 text-right", tone(s.pct))}>{pct(s.pct)}</span></div>
          {s.why && <p className="text-[13px] text-mute">{s.why}</p>}</div>)}</div></div>}
      {flows && <div className="panel"><p className="eyebrow mb-3">Who bought{flows.period ? ` · ${flows.period}` : ""}</p>
        <div className="grid grid-cols-2 gap-2">{([["Foreign funds (FIIs)", flows.fii], ["Indian funds (DIIs)", flows.dii]] as const).map(([k, v]) => v != null && (
          <div key={k} className="rounded-2xl bg-panel2 px-3 py-2.5"><span className="block text-[12px] text-mute">{k}</span><b className={cx("num block text-lg", tone(v))}>{crore(v)}</b></div>))}</div></div>}
      {agenda.length > 0 && <div className="panel"><p className="eyebrow mb-3">Coming up</p>
        <div className="grid gap-2.5">{agenda.map((a, i) => { const n = diff(today(), a.date); return <div key={i} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 text-sm">
          <span><b>{fd(a.date)}</b><span className="block text-xs text-mute">{n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}</span></span>
          <p><b>{a.what}</b>{a.why && <span className="block text-mute">{a.why}</span>}</p></div>; })}</div></div>}
    </div>
  </Section>;
}
