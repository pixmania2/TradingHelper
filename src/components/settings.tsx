"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import { capitalInfo, cfg } from "@/lib/domain";
import { inr, num } from "@/lib/format";
import type { Settings as Cfg } from "@/lib/types";
import { useActions } from "@/components/actions";
import { Section } from "@/components/ui";
import { ThemeChoice } from "@/components/theme";

export function Settings() {
  const { items, put, flash } = useDesk();
  const act = useActions();
  const c = cfg(items);
  const [msg, setMsg] = useState("");
  return <>
    <Section eyebrow="Rules" title="Your rules">
      <form className="panel grid grid-cols-1 gap-x-3 md:grid-cols-2" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget), h = num(f.get("hold")), vd = num(f.get("valid"));
        if (h == null || h < 0 || !vd || vd < 1) { setMsg("Holding days must be 0 or more, clearance days 1 or more."); return; }
        setMsg("");
        put({ ...(items.get("settings") || {}), id: "settings", type: "settings", holdDays: Math.round(h), validDays: Math.round(vd),
          capital: capitalInfo(items).total, preclear: f.get("preclear") === "on", maxPct: num(f.get("max")) || 10, taxSlab: num(f.get("slab")) ?? 30 } as Cfg);
        flash("Settings saved.");
      }}>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Minimum holding period (days, 0 for none)<input className="mt-1 font-normal" name="hold" type="number" inputMode="numeric" defaultValue={c.holdDays} /></label>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Pre-clearance valid for (days, incl. approval day)<input className="mt-1 font-normal" name="valid" type="number" inputMode="numeric" defaultValue={c.validDays} /></label>
        <div className="mb-3 text-[13px] font-semibold text-mute">Capital for investing<div className="mt-1.5 flex items-center gap-2"><span className="num flex-1 rounded-xl bg-panel2 px-3 py-2.5 text-base text-ink">{inr(capitalInfo(items).total)}</span><button type="button" className="btn btn-sm" onClick={() => act.money()}>Add money</button></div></div>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Max per stock (% of capital)<input className="mt-1 font-normal" name="max" type="number" inputMode="decimal" defaultValue={c.maxPct} /></label>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Income tax slab (%), for bonds sold within a year<select className="mt-1 font-normal" name="slab" defaultValue={String(c.taxSlab ?? 30)}>{[0, 5, 10, 15, 20, 30].map((v) => <option key={v} value={v}>{v}%</option>)}</select></label>
        <label className="col-span-full mb-3 flex items-start gap-3 rounded-2xl border border-line bg-panel2 px-3 py-2.5 text-sm font-medium"><input type="checkbox" name="preclear" defaultChecked={c.preclear !== false} /> My employer requires me to pre-clear trades (adds a Pre-cleared step to every trade)</label>
        <div className="col-span-full flex flex-wrap items-center gap-2"><button className="btn btn-pri" type="submit">Save settings</button>{msg && <span className="text-sm font-semibold text-hot">{msg}</span>}</div>
      </form>
    </Section>
    <Section eyebrow="Looks" title="Appearance">
      <div className="panel flex flex-wrap items-center justify-between gap-3"><p className="text-[15px]">Light, dark, or follow your phone.</p><ThemeChoice /></div>
    </Section>
  </>;
}

export function YourData() {
  const { signOut } = useDesk();
  const act = useActions();
  return <>
    <Section eyebrow="Private to your login" title="Your data">
      <div className="panel">
        <p className="mb-3">Saved to your private Supabase database. Only your login can read it, and it syncs live between your phone and laptop.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={act.importDialog}>Import from Console</button>
          <button className="btn" onClick={act.backup}>Backup and restore</button>
          <button className="btn" onClick={signOut}>Sign out</button>
        </div>
      </div>
    </Section>
  </>;
}
