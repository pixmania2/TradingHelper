"use client";
import { useEffect, useState } from "react";

type Pref = "auto" | "light" | "dark";
const apply = (p: Pref) => {
  const dark = p === "dark" || (p === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
};

const ICON: Record<Pref, string> = {
  light: "M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  dark: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  auto: "M12 3a9 9 0 1 0 0 18V3z M12 3a9 9 0 0 1 0 18",
};
const NEXT: Record<Pref, Pref> = { auto: "light", light: "dark", dark: "auto" };
const LABEL: Record<Pref, string> = { auto: "Theme: follows phone", light: "Theme: light", dark: "Theme: dark" };

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [pref, setPref] = useState<Pref>("auto");
  useEffect(() => { setPref((localStorage.getItem("td-theme") as Pref) || "auto"); }, []);
  useEffect(() => {
    if (pref !== "auto") return;
    const m = matchMedia("(prefers-color-scheme: dark)"), f = () => apply("auto");
    m.addEventListener("change", f); return () => m.removeEventListener("change", f);
  }, [pref]);
  return (
    <button type="button" aria-label={LABEL[pref]} title={LABEL[pref]} className={`btn btn-ghost size-11 rounded-full p-0 ${className}`}
      onClick={() => { const n = NEXT[pref]; setPref(n); localStorage.setItem("td-theme", n); apply(n); }}>
      <svg key={pref} viewBox="0 0 24 24" className="size-5 animate-pop" fill={pref === "dark" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={ICON[pref]} />
      </svg>
    </button>
  );
}

export function ThemeChoice() {
  const [pref, setPref] = useState<Pref>("auto");
  useEffect(() => { setPref((localStorage.getItem("td-theme") as Pref) || "auto"); }, []);
  return (
    <div className="inline-flex rounded-full border border-line bg-panel2 p-1" role="radiogroup" aria-label="Theme">
      {(["auto", "light", "dark"] as Pref[]).map((p) => (
        <button key={p} role="radio" aria-checked={pref === p} onClick={() => { setPref(p); localStorage.setItem("td-theme", p); apply(p); }}
          className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition-colors ${pref === p ? "bg-panel text-ink shadow-card" : "text-mute"}`}>
          {p === "auto" ? "Auto" : p}
        </button>
      ))}
    </div>
  );
}
