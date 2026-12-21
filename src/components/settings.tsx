"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import { capitalInfo, cfg } from "@/lib/domain";
import { inr, num } from "@/lib/format";
import { REGIMES, incomeTax, taxProfile, type Regime } from "@/lib/tax";
import type { Settings as Cfg } from "@/lib/types";
import { useActions } from "@/components/actions";
import { Section } from "@/components/ui";
import { ThemeChoice } from "@/components/theme";

export function Settings() {
  const { items, put, flash } = useDesk();
  const act = useActions();
  const c = cfg(items);
  const [msg, setMsg] = useState("");
  const [tx, setTx] = useState({ comp: c.comp ?? null as number | null, salaried: c.salaried !== false, regime: (c.regime || "new") as Regime, deductions: c.deductions ?? null as number | null });
  return <>
    <Section eyebrow="Rules" title="Your rules">
      <form className="panel grid grid-cols-1 gap-x-3 md:grid-cols-2" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget), h = num(f.get("hold")), vd = num(f.get("valid"));
        if (h == null || h < 0 || !vd || vd < 1) { setMsg("Holding days must be 0 or more, clearance days 1 or more."); return; }
        setMsg("");
        put({ ...(items.get("settings") || {}), id: "settings", type: "settings", holdDays: Math.round(h), validDays: Math.round(vd),
          capital: capitalInfo(items).total, preclear: f.get("preclear") === "on", broker: f.get("broker") === "statement" ? "statement" : "kite", maxPct: num(f.get("max")) || 10, tradeCap: Math.max(0, Math.round(num(f.get("cap")) || 0)),
          comp: tx.comp && tx.comp > 0 ? tx.comp : undefined, salaried: tx.salaried, regime: tx.regime, deductions: tx.regime === "old" ? tx.deductions ?? undefined : undefined } as Cfg);
        flash("Settings saved.");
      }}>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Minimum holding period (days, 0 for none)<input className="mt-1 font-normal" name="hold" type="number" inputMode="numeric" defaultValue={c.holdDays} /></label>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Pre-clearance valid for (days, incl. approval day)<input className="mt-1 font-normal" name="valid" type="number" inputMode="numeric" defaultValue={c.validDays} /></label>
        <div className="mb-3 text-[13px] font-semibold text-mute">Capital for investing<div className="mt-1.5 flex items-center gap-2"><span className="num flex-1 rounded-xl bg-panel2 px-3 py-2.5 text-base text-ink">{inr(capitalInfo(items).total)}</span><button type="button" className="btn btn-sm" onClick={() => act.money()}>Add money</button></div></div>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Max per stock (% of capital)<input className="mt-1 font-normal" name="max" type="number" inputMode="decimal" defaultValue={c.maxPct} /></label>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Max trades per quarter (0 for no limit)<input className="mt-1 font-normal" name="cap" type="number" inputMode="numeric" defaultValue={c.tradeCap || 0} /><span className="mt-1 block text-xs font-normal">Same stock, same direction, same day counts as one trade. Mutual funds don&apos;t count.</span></label>
        <label className="mb-3 block text-[13px] font-semibold text-mute">Holdings come from<select className="mt-1 font-normal" name="broker" defaultValue={c.broker || "kite"}><option value="kite">Zerodha Kite sync</option><option value="statement">Holdings statement upload (other brokers)</option></select></label>
        <TaxFields c={c} tx={tx} setTx={setTx} />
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

type Tx = { comp: number | null; salaried: boolean; regime: Regime; deductions: number | null };
function TaxFields({ c, tx, setTx }: { c: Cfg; tx: Tx; setTx: (f: (t: Tx) => Tx) => void }) {
  const it = incomeTax(taxProfile({ ...c, comp: tx.comp ?? undefined, salaried: tx.salaried, regime: tx.regime, deductions: tx.deductions ?? undefined }));
  const R = REGIMES[tx.regime];
  return <div className="col-span-full mb-3 rounded-2xl border border-line bg-panel2 p-3">
    <div className="mb-2 text-[13px] font-semibold text-mute">Income tax <span className="font-normal">· sets your slab, so tax estimates fit you</span></div>
    <div className="grid grid-cols-1 gap-x-3 md:grid-cols-2">
      <label className="mb-3 block text-[13px] font-semibold text-mute">Total yearly compensation (₹, before tax)<input className="mt-1 font-normal" type="number" inputMode="numeric" placeholder="e.g. 1200000"
        value={tx.comp ?? ""} onChange={(e) => setTx((t) => ({ ...t, comp: num(e.target.value) }))} /><span className="mt-1 block font-normal">Salary, bonus and other income such as interest and rent. Not share or bond gains: the app adds those.</span></label>
      <label className="mb-3 block text-[13px] font-semibold text-mute">Tax regime<select className="mt-1 font-normal" value={tx.regime} onChange={(e) => setTx((t) => ({ ...t, regime: e.target.value as Regime }))}>
        <option value="new">New regime (default)</option><option value="old">Old regime</option></select></label>
      {tx.regime === "old" && <label className="mb-3 block text-[13px] font-semibold text-mute">Deductions you claim (₹, 80C, 80D, HRA and so on)<input className="mt-1 font-normal" type="number" inputMode="numeric" placeholder="e.g. 150000"
        value={tx.deductions ?? ""} onChange={(e) => setTx((t) => ({ ...t, deductions: num(e.target.value) }))} /></label>}
      <label className="mb-3 flex items-start gap-3 self-end text-sm font-medium"><input type="checkbox" checked={tx.salaried} onChange={(e) => setTx((t) => ({ ...t, salaried: e.target.checked }))} /> Salaried or pensioner (₹{R.stdDeduction.toLocaleString("en-IN")} standard deduction)</label>
    </div>
    <p className="text-sm">{it ? <>{R.label} · taxable income {inr(it.income)} · <b>{Math.round(it.slab * 100)}% slab</b> · tax on income {it.tax < 1 ? <b className="text-ok">nil{it.rebate > 0 ? " after the 87A rebate" : ""}</b> : <b className="num">{inr(it.tax)}</b>}.
      {it.rebateRoom > 0 && tx.regime === "new" && <> Bond and other slab-rate income up to {inr(it.rebateRoom)} more stays tax-free. Share and ETF gains are always taxed, and they count towards the ₹12 lakh limit too.</>}</>
      : <span className="text-mute">Add your compensation to work out your slab. Until then estimates use a flat {c.taxSlab ?? 30}% for bonds sold within a year.</span>}</p>
  </div>;
}
