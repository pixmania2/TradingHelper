"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDesk } from "@/lib/store";
import { openLots } from "@/lib/domain";
import { today } from "@/lib/format";
import { demoFacts } from "@/lib/demo";
import { checks, holdings, type Check, type FactMap, type Tone } from "@/lib/health";
import { cx } from "./ui";

/** Sector and market sensitivity for what is held now. Kept for the day in this tab; without it the page still works on built-in sectors. */
export function useFacts() {
  const { items, demo, userId } = useDesk();
  const syms = useMemo(() => [...new Set(openLots(items).map((l) => l.sym))].sort(), [items]);
  const [st, setSt] = useState<{ facts: FactMap; loading: boolean; failed: boolean }>({ facts: {}, loading: true, failed: false });
  const key = `td-health:${userId}:${today()}:${syms.join(",")}`;
  useEffect(() => {
    if (!syms.length) { setSt({ facts: {}, loading: false, failed: false }); return; }
    if (demo) { setSt({ facts: demoFacts(syms), loading: false, failed: false }); return; }
    try { const c = sessionStorage.getItem(key); if (c) { setSt({ facts: JSON.parse(c), loading: false, failed: false }); return; } } catch {}
    let live = true;
    setSt((s) => ({ ...s, loading: true, failed: false }));
    fetch(`/api/market/health?syms=${encodeURIComponent(syms.join(","))}`)
      .then(async (r) => { if (!r.ok) throw new Error(); return (await r.json()) as { facts: FactMap }; })
      .then(({ facts }) => {
        if (!live) return;
        const got = Object.values(facts).some((f) => f.beta != null);
        if (got) try { sessionStorage.setItem(key, JSON.stringify(facts)); } catch {}
        setSt({ facts, loading: false, failed: !got });
      })
      .catch(() => live && setSt({ facts: {}, loading: false, failed: true }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, demo]);
  return st;
}

const ICON: Record<Tone, string> = { ok: "✓", warn: "!", hot: "!!" };
const WORD: Record<Tone, string> = { ok: "Fine", warn: "Watch", hot: "Act" };
export function ToneBadge({ tone }: { tone: Tone }) {
  return <span role="img" aria-label={WORD[tone]} title={WORD[tone]} className={cx("grid size-8 flex-none place-items-center rounded-full font-display text-sm font-bold", tone === "ok" ? "bg-okbg text-ok" : tone === "warn" ? "bg-warnbg text-warn" : "bg-hotsoft text-hot")}>{ICON[tone]}</span>;
}
export const headline = (list: Check[]) => {
  const n = list.filter((c) => c.tone !== "ok").length;
  return n ? `${n} ${n === 1 ? "thing" : "things"} to look at` : "Nothing stands out";
};

/** Short version for the Holdings page: the most important finding and a way in. */
export function HealthCard() {
  const { items } = useDesk();
  const { facts, loading } = useFacts();
  const list = useMemo(() => checks(items, holdings(items, facts)), [items, facts]);
  if (!list.length) return null;
  if (loading) return <div className="skeleton mb-7 h-20 rounded-3xl md:mb-10" aria-label="Checking portfolio health" />;
  const first = list[0];
  return (
    <Link href="/health" className="panel group mb-7 flex items-center gap-3 transition-transform active:scale-[.99] md:mb-10 md:hover:-translate-y-0.5">
      <ToneBadge tone={first.tone} />
      <span className="flex-1"><b className="block font-display text-lg leading-tight">Health check: {headline(list).toLowerCase()}</b><span className="text-[13px] text-mute">{first.tone === "ok" ? "Sectors, concentration, overlap and a market-fall test" : first.title}</span></span>
      <span className="text-mute transition-transform group-hover:translate-x-1" aria-hidden>→</span>
    </Link>
  );
}
