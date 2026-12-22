"use client";
import { useState } from "react";
import { useDesk } from "@/lib/store";
import { ipoCalendar } from "@/lib/research";
import { IpoCalendar, ResearchCards } from "@/components/research";
import { cx } from "@/components/ui";

export default function ResearchPage() {
  const { items } = useDesk();
  const [tab, setTab] = useState<"stocks" | "ipos">("stocks");
  const open = ipoCalendar(items).groups.find((g) => g.stage === "Open now")?.list.length || 0;
  return <>
    <div className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-line bg-panel p-1 shadow-card md:max-w-md" role="group" aria-label="What to show">
      {([["stocks", "Research cards"], ["ipos", "IPO calendar"]] as const).map(([k, label]) => (
        <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}
          className={cx("min-h-11 cursor-pointer rounded-full px-3 text-[15px] font-semibold transition-colors", tab === k ? "bg-ink text-bg" : "text-mute hover:text-ink")}>{label}{k === "ipos" && open > 0 && <span className="ml-1.5 inline-grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-[#15172b]" aria-label={`${open} open now`}>{open}</span>}</button>
      ))}
    </div>
    {tab === "stocks" ? <ResearchCards /> : <IpoCalendar />}
  </>;
}
