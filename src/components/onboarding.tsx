"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import type { Settings } from "@/lib/types";
import { cx } from "./ui";

function Choice({ value, set, options }: { value: string; set: (v: string) => void; options: [string, string, string][] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map(([k, title, d]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => set(k)}
          className={cx("rounded-2xl border p-3.5 text-left transition-all active:scale-[.98]", value === k ? "border-brand bg-brandsoft shadow-card" : "border-line bg-panel hover:border-brand/50")}>
          <b className="block">{title}</b><span className="text-sm text-mute">{d}</span>
        </button>
      ))}
    </div>
  );
}

/** First login: how this person trades, so the desk shows the right steps. */
export function Onboarding() {
  const { put, name } = useDesk();
  const [exp, setExp] = useState("Experienced");
  const [pre, setPre] = useState("no");
  const [hold, setHold] = useState("0");
  const [maxPct, setMax] = useState("15");
  const [comp, setComp] = useState("");
  const [broker, setBroker] = useState("kite");
  return (
    <section className="mx-auto max-w-2xl animate-rise">
      <p className="eyebrow mb-1">Welcome{name ? `, ${name}` : ""}</p>
      <h2 className="text-[26px] md:text-3xl">Let&apos;s set up your desk</h2>
      <p className="mute mt-1 mb-5">A few quick questions. You can change any of this later in Profile and settings.</p>
      <div className="panel grid gap-6">
        <div><h3 className="mb-2 text-lg">How long have you been investing?</h3>
          <Choice value={exp} set={setExp} options={[["New", "Just starting", "Claude builds a starter plan with exact buys."], ["Experienced", "A seasoned trader", "Claude reviews your portfolio and suggests what to add, trim or exit."]]} /></div>
        <div><h3 className="mb-2 text-lg">Does an employer make you pre-clear trades?</h3>
          <Choice value={pre} set={(v) => { setPre(v); setHold(v === "yes" ? "60" : "0"); }} options={[["no", "No", "Trade any time. No approval step."], ["yes", "Yes", "Adds a Pre-cleared step and tracks same-day approval."]]} /></div>
        <div><h3 className="mb-2 text-lg">Where do you hold your shares?</h3>
          <Choice value={broker} set={setBroker} options={[["kite", "Zerodha (Kite)", "Sync holdings and today's trades straight from Kite."], ["statement", "Another broker", "Upload your holdings statement (CSV) from your broker's app."]]} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] font-semibold text-mute">Minimum holding period (days)
            <input className="mt-1.5 font-normal" type="number" inputMode="numeric" value={hold} onChange={(e) => setHold(e.target.value)} />
            <span className="mt-1 block text-xs font-normal">0 means no lock. Use it if a rule stops you selling early.</span></label>
          <label className="block text-[13px] font-semibold text-mute">Most in one stock (% of capital)
            <input className="mt-1.5 font-normal" type="number" inputMode="decimal" value={maxPct} onChange={(e) => setMax(e.target.value)} /></label>
        </div>
        <label className="block text-[13px] font-semibold text-mute">Total yearly compensation (₹, before tax)
          <input className="mt-1.5 font-normal" type="number" inputMode="numeric" placeholder="e.g. 1200000" value={comp} onChange={(e) => setComp(e.target.value)} />
          <span className="mt-1 block text-xs font-normal">Optional, private to your login. Works out your tax slab (new regime, salaried; change it in settings), so tax estimates are right for you.</span></label>
        <button className="btn btn-pri" onClick={() => put({
          id: "settings", type: "settings", experience: exp, preclear: pre === "yes", holdDays: Math.max(0, Math.round(Number(hold) || 0)),
          validDays: 1, capital: 0, maxPct: Number(maxPct) || 15, onboarded: true, broker: broker as Settings["broker"],
          ...(Number(comp) > 0 ? { comp: Number(comp), salaried: true, regime: "new" } : {}),
        } as Settings)}>Set up my desk →</button>
      </div>
    </section>
  );
}
