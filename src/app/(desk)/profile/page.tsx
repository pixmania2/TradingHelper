"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import { fd, num, today } from "@/lib/format";
import type { Plan, Prefs } from "@/lib/types";
import { Section, cx } from "@/components/ui";
import { Settings, YourData } from "@/components/settings";

const RISK = [["Conservative", "Protect what I have. Small, steady gains.", "🛡"], ["Balanced", "Some ups and downs for better returns.", "⚖"],
  ["Growth", "Happy to ride dips for higher long-term growth.", "📈"], ["Aggressive", "Big swings are fine if the upside is big.", "🚀"]];
const HORIZON = ["Under 1 year", "1 to 3 years", "3 to 5 years", "5+ years"];
const GOAL = ["Grow wealth", "Steady income (dividends)", "Save for a goal", "Beat FD returns"];
const INSTR = ["Index ETFs", "Large-cap stocks", "Mid and small caps", "Bonds", "Gold ETFs", "IPOs"];
const SECTORS = ["Banks and finance", "IT", "Pharma and healthcare", "FMCG and consumer", "Auto and EV", "Defence", "Railways and infra",
  "Power and renewables", "Telecom", "Metals", "Real estate", "Chemicals"];
const AVOID_EXTRA = ["Tobacco and alcohol", "Gambling", "Oil and gas"];
const EMERGENCY = ["Yes, fully", "Partly", "Not yet"];

function Chips({ options, value, onChange, multi, tone = "brand" }: { options: string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean; tone?: "brand" | "hot" }) {
  return (
    <div className="flex flex-wrap gap-2" role={multi ? "group" : "radiogroup"}>
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button key={o} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on}
            onClick={() => onChange(multi ? (on ? value.filter((x) => x !== o) : [...value, o]) : [o])}
            className={cx("rounded-full border px-3.5 py-2 text-sm font-semibold transition-all active:scale-95",
              on ? (tone === "hot" ? "border-hot bg-hotsoft text-hot" : "border-brand bg-brandsoft text-brand") : "border-line bg-panel text-mute hover:border-brand/50")}>
            {on && (tone === "hot" ? "✕ " : "✓ ")}{o}
          </button>
        );
      })}
    </div>
  );
}

const Q = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <div className="border-b border-line py-5 first:pt-0 last:border-0 last:pb-0">
    <h3 className="text-lg">{title}</h3>{hint && <p className="mute mb-3 mt-0.5">{hint}</p>}{!hint && <div className="mb-3" />}{children}
  </div>
);

export default function Profile() {
  const { items, put, flash } = useDesk();
  const cur = (items.get("prefs") as Prefs | undefined) || ({ id: "prefs", type: "prefs" } as Prefs);
  const [p, setP] = useState<Prefs>(cur);
  const set = (k: keyof Prefs, v: unknown) => setP((x) => ({ ...x, [k]: v }));
  const one = (v?: string) => (v ? [v] : []);
  const P = items.get("plan") as Plan | undefined;
  const pending = !!cur.updated && (!P?.prefsSeen || P.prefsSeen < cur.updated);
  return (
    <>
      <Section eyebrow={cur.updated ? `Last updated ${fd(cur.updated)}` : "Takes a minute"} title="Investor profile">
        <p className="mute mb-4 max-w-2xl">Claude reads this before every morning run, so the plan and the calls fit how you like to invest. Change it any time; the next run re-tunes the plan and notes what changed under Plan updates. Your firm&apos;s rules (pre-clearance, 60-day hold, no F&amp;O) always apply on top.</p>
        {pending && <div className="mb-4 flex items-start gap-3 rounded-2xl border border-accent/40 bg-accentsoft px-4 py-3 text-sm"><span className="mt-1 size-2.5 flex-none animate-pulse rounded-full bg-accent" /><p>Saved. Claude applies this profile to the plan on the next weekday morning run and notes what changed.</p></div>}
        {!pending && cur.updated && P?.prefsSeen && <div className="mb-4 rounded-2xl bg-okbg px-4 py-3 text-sm text-ok">✓ The plan was tuned to this profile on {fd(P.prefsSeen)}.</div>}
        <form className="panel" onSubmit={(e) => {
          e.preventDefault();
          put({ ...p, id: "prefs", type: "prefs", updated: today() });
          flash("Profile saved. The next morning run will tune the plan to it.");
        }}>
          <Q title="Risk appetite" hint="How would you feel if your portfolio fell 15% in a month?">
            <div className="grid gap-2 sm:grid-cols-2">
              {RISK.map(([k, d, ic]) => (
                <button key={k} type="button" onClick={() => set("risk", k)} aria-pressed={p.risk === k}
                  className={cx("flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[.98]", p.risk === k ? "border-brand bg-brandsoft shadow-card" : "border-line bg-panel hover:border-brand/50")}>
                  <span className="text-2xl">{ic}</span><span><b className="block">{k}</b><span className="text-sm text-mute">{d}</span></span>
                </button>
              ))}
            </div>
          </Q>
          <Q title="Investment horizon" hint="How long can most of this money stay invested?"><Chips options={HORIZON} value={one(p.horizon)} onChange={(v) => set("horizon", v[0])} /></Q>
          <Q title="Main goal"><Chips options={GOAL} value={one(p.goal)} onChange={(v) => set("goal", v[0])} /></Q>
          <Q title="What you want to own" hint="Pick all that apply."><Chips multi options={INSTR} value={p.instruments || []} onChange={(v) => set("instruments", v)} /></Q>
          <Q title="Sectors you like" hint="Claude looks here first for new ideas."><Chips multi options={SECTORS} value={p.sectors || []} onChange={(v) => set("sectors", v)} /></Q>
          <Q title="Sectors to avoid" hint="Claude won't suggest these."><Chips multi tone="hot" options={[...SECTORS, ...AVOID_EXTRA]} value={p.avoid || []} onChange={(v) => set("avoid", v)} /></Q>
          <Q title="Emergency fund" hint="Do you have 3 to 6 months of expenses kept aside outside this money?"><Chips options={EMERGENCY} value={one(p.emergency)} onChange={(v) => set("emergency", v[0])} /></Q>
          <Q title="How much you might add each month (₹)" hint="Optional. Helps Claude pace buys, like a SIP.">
            <input type="number" inputMode="decimal" className="max-w-xs" value={p.monthly ?? ""} onChange={(e) => set("monthly", num(e.target.value))} placeholder="e.g. 5000" />
          </Q>
          <Q title="Anything else" hint="Goals, dates, companies you love or won't touch, ethical choices, anything.">
            <textarea value={p.notes || ""} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. Saving for a bike in 2028. Prefer dividend payers. No Adani group." />
          </Q>
          <div className="sticky bottom-[calc(88px+env(safe-area-inset-bottom))] mt-5 flex gap-2 md:bottom-4">
            <button className="btn btn-pri min-w-36" type="submit">Save profile</button>
          </div>
        </form>
      </Section>
      <Settings />
      <YourData />
    </>
  );
}
