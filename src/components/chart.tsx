"use client";
import { useEffect, useRef, useState } from "react";
import { fd, inr } from "@/lib/format";
import type { Point } from "@/lib/returns";

const short = (v: number) => (Math.abs(v) >= 1e7 ? `₹${(v / 1e7).toFixed(1)}Cr` : Math.abs(v) >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : `₹${Math.round(v / 1e3)}k`);

/** Two lines on one ₹ axis: the portfolio and the same money in the Nifty 50. Hover or drag for the values on any day. */
export function PerfChart({ points, note }: { points: Point[]; note?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  if (points.length < 2) return null;
  const h = w < 520 ? 220 : 280, padL = 52, padR = 12, padT = 14, padB = 26;
  const vals = points.flatMap((p) => [p.value, p.nifty, p.invested]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const span = hi - lo || hi * 0.1 || 1; lo -= span * 0.08; hi += span * 0.08;
  const x = (i: number) => padL + (i / (points.length - 1)) * (w - padL - padR);
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (h - padT - padB);
  const path = (k: "value" | "nifty" | "invested") => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const step = points.map((p, i) => `${i ? `L${x(i).toFixed(1)} ${y(points[i - 1].invested).toFixed(1)}L` : "M"}${x(i).toFixed(1)} ${y(p.invested).toFixed(1)}`).join("");
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / 4);
  const xt = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const pick = (cx: number) => { const r = (cx - padL) / (w - padL - padR); setHover(Math.max(0, Math.min(points.length - 1, Math.round(r * (points.length - 1))))); };
  const hp = hover != null ? points[hover] : null;
  const end = points[points.length - 1];
  return (
    <div ref={box} className="relative select-none">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-mute">
        <span className="flex items-center gap-1.5"><i className="inline-block h-[3px] w-5 rounded-full bg-brand" />Your portfolio</span>
        <span className="flex items-center gap-1.5"><svg width="20" height="4" aria-hidden><path d="M0 2H20" stroke="var(--mute)" strokeWidth="2" strokeDasharray="4 3" /></svg>Same money in Nifty 50</span>
        <span className="flex items-center gap-1.5"><svg width="20" height="4" aria-hidden><path d="M0 2H20" stroke="var(--line)" strokeWidth="2" /></svg>Money put in</span>
        {note && <span className="ml-auto text-[12px] font-semibold text-warn">{note}</span>}
      </div>
      <svg width={w} height={h} className="block touch-pan-y" role="img" aria-label="Portfolio value against the same money in the Nifty 50"
        onPointerMove={(e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerDown={(e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHover(null)}>
        {ticks.map((v) => <g key={v}><line x1={padL} x2={w - padR} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" /><text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">{short(v)}</text></g>)}
        {xt.map((i) => <text key={i} x={x(i)} y={h - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--mute)">{fd(points[i].date)}</text>)}
        <path d={step} fill="none" stroke="var(--line)" strokeWidth="2" />
        <path d={path("nifty")} fill="none" stroke="var(--mute)" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        <path d={path("value")} fill="none" stroke="var(--brand)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(points.length - 1)} cy={y(end.value)} r="4" fill="var(--brand)" stroke="var(--panel)" strokeWidth="2" />
        {hp && <g>
          <line x1={x(hover!)} x2={x(hover!)} y1={padT} y2={h - padB} stroke="var(--mute)" strokeWidth="1" opacity=".5" />
          <circle cx={x(hover!)} cy={y(hp.nifty)} r="4" fill="var(--mute)" stroke="var(--panel)" strokeWidth="2" />
          <circle cx={x(hover!)} cy={y(hp.value)} r="4.5" fill="var(--brand)" stroke="var(--panel)" strokeWidth="2" />
        </g>}
      </svg>
      {hp && <div className="pointer-events-none absolute top-8 z-10 min-w-44 rounded-2xl border border-line bg-panel px-3 py-2 text-[13px] shadow-card"
        style={{ left: Math.min(Math.max(x(hover!) - 88, 0), w - 180) }}>
        <b className="block">{fd(hp.date)}</b>
        <div className="flex justify-between gap-3"><span className="text-mute">Portfolio</span><span className="num">{inr(hp.value)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-mute">In Nifty 50</span><span className="num">{inr(hp.nifty)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-mute">Put in</span><span className="num">{inr(hp.invested)}</span></div>
      </div>}
      <details className="mt-2 text-[13px]"><summary className="cursor-pointer text-mute">Show as table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
          <table className="w-full text-right tabular-nums"><thead className="sticky top-0 bg-panel2 text-mute"><tr><th className="p-2 text-left">Date</th><th className="p-2">Portfolio</th><th className="p-2">In Nifty 50</th><th className="p-2">Put in</th></tr></thead>
            <tbody>{points.filter((_, i) => i === points.length - 1 || i % 5 === 0).reverse().map((p) => <tr key={p.date} className="border-t border-line"><td className="p-2 text-left">{fd(p.date)}</td><td className="p-2">{inr(p.value)}</td><td className="p-2">{inr(p.nifty)}</td><td className="p-2">{inr(p.invested)}</td></tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}
