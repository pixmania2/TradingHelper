"use client";
import { DemoBar, Tour } from "./tour";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useDesk } from "@/lib/store";
import { kpis } from "@/lib/domain";
import { fds, pct } from "@/lib/format";
import { useActions } from "./actions";
import { useKeepCalls } from "./scorecard";
import { CountUp } from "./countup";
import { ThemeToggle } from "./theme";
import { cx } from "./ui";

const DESK = [["/", "Overview"], ["/holdings", "Holdings"], ["/returns", "Returns"], ["/scorecard", "Scorecard"], ["/trades", "Trades"], ["/ideas", "Ideas"], ["/research", "Research"], ["/market", "Market"], ["/upcoming", "Upcoming"], ["/profile", "Profile and settings"]] as const;
const MOBILE = [["/", "Home", "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"], ["/holdings", "Holdings", "M4 20V10M10 20V4M16 20v-7M22 20H2"],
  ["/returns", "Returns", "M3 17l6-6 4 4 8-8M15 7h6v6"], ["/trades", "Trades", "M4 7h13l-3-3M20 17H7l3 3"],
  ["/more", "More", "M5 12h.01M12 12h.01M19 12h.01"]] as const;
const MORE = ["/more", "/scorecard", "/ideas", "/research", "/market", "/upcoming", "/profile"];

export function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="12" fill="#fbbf24" />
      <path d="M11 9v22M20 13v14M29 7v18" stroke="#15172b" strokeWidth="2" strokeLinecap="round" />
      <rect x="8.5" y="14" width="5" height="10" rx="1.5" fill="#15172b" />
      <rect x="17.5" y="17" width="5" height="6" rx="1.5" fill="#f5f3ee" stroke="#15172b" strokeWidth="1.6" />
      <rect x="26.5" y="10" width="5" height="11" rx="1.5" fill="#15172b" />
    </svg>
  );
}

const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const desk = useDesk();
  const act = useActions();
  useKeepCalls();
  const k = kpis(desk.items);
  // The prebuilt page doesn't know the visitor's clock. Showing date and greeting only once the desk has loaded
  // keeps the first render identical to it; a mismatch makes React redo the page and drop the dark theme.
  const now = desk.mode !== "loading";
  const ret = k.inv ? (k.val - k.inv) / k.inv * 100 : null;
  const tiles: { v: string; l: string; tone?: string }[] = [
    ...(k.holdDays > 0 ? [{ v: String(k.locked.length), l: `${k.locked.length === 1 ? "stock" : "stocks"} in the ${k.holdDays}-day lock`, tone: k.locked.length ? "text-[#fda4af]" : "" },
      { v: String(k.stocks.length - k.locked.length), l: "free to sell", tone: "text-[#86efac]" }]
      : [{ v: String(k.stocks.length), l: "stocks held", tone: "" }, { v: k.val ? `₹${(k.val / 1e5).toFixed(k.val >= 1e7 ? 0 : 2)}L` : "–", l: "current value", tone: "" }]),
    { v: String(k.pending.length), l: "trades in progress", tone: k.pending.length ? "text-accent" : "" },
    ...(k.holdDays > 0 ? [{ v: k.next ? `${k.next.i.left}d` : "–", l: k.next ? `${k.next.l.sym} unlocks ${fds(k.next.i.el)}` : "next unlock" }] : []),
    { v: ret != null ? pct(ret) : "–", l: k.inv ? `on ₹${Math.round(k.inv).toLocaleString("en-IN")}${k.miss ? ` · ${k.miss} unpriced` : ""}` : "return", tone: ret == null ? "" : ret >= 0 ? "text-[#86efac]" : "text-[#fda4af]" },
  ];
  const on = (href: string) => href === "/" ? path === "/" : path.startsWith(href) || (href === "/holdings" && path.startsWith("/health"));
  return (
    <div className="min-h-dvh pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-0">
      <DemoBar />
      <header className="hero relative isolate overflow-hidden rounded-b-[32px] pt-[calc(14px+env(safe-area-inset-top))] text-white md:rounded-b-[40px] md:pt-7">
        <div className="dots pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <div className="pointer-events-none absolute -top-24 -right-16 -z-10 size-72 animate-blob rounded-full bg-[#fbbf24]/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-10 -z-10 size-72 animate-blob rounded-full bg-[#c084fc]/35 blur-3xl [animation-delay:-6s]" />
        <svg className="pointer-events-none absolute right-0 bottom-0 -z-10 h-28 w-2/3 opacity-25 md:h-40" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden>
          <path d="M0 70 L30 60 L55 64 L80 45 L105 52 L130 35 L160 40 L185 22 L210 30 L240 14 L270 20 L300 6" fill="none" stroke="white" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d="M0 70 L30 60 L55 64 L80 45 L105 52 L130 35 L160 40 L185 22 L210 30 L240 14 L270 20 L300 6 V80 H0Z" fill="url(#g)" />
          <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="white" stopOpacity=".5" /><stop offset="1" stopColor="white" stopOpacity="0" /></linearGradient></defs>
        </svg>
        <div className="mx-auto max-w-[1240px] px-4 md:px-6">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5"><Logo /><span className="font-display text-xl font-bold tracking-tight">Trade desk</span></Link>
            <div className="flex items-center gap-2">
              <button className="btn btn-ghost hidden md:inline-flex" onClick={() => act.idea()}>New idea</button>
              <ThemeToggle />
              <button className="btn border-transparent bg-accent text-[#15172b] shadow-[0_6px_20px_-6px_#fbbf24] hover:brightness-105" onClick={() => act.trade()}>
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>Trade
              </button>
            </div>
          </div>
          <div className={cx(path !== "/" && "hidden md:block")}>
          <div className="mt-5 animate-rise md:mt-8">
            <p className="text-sm text-white/70">{now ? new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "\u00a0"} {now && k.holdDays > 0 ? ` · hold ${k.holdDays} days` : ""}</p>
            <h1 className="mt-1 text-[28px] md:text-5xl">{now ? greet() : "\u00a0"}{desk.name ? `, ${desk.name}` : ""}</h1>
          </div>
          <div className="-mx-4 mt-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-5 [scrollbar-width:none] md:mx-0 md:mt-7 md:grid md:grid-cols-5 md:gap-3 md:px-0 md:pb-7">
            {tiles.map((t, i) => (
              <div key={t.l} style={{ animationDelay: `${80 + i * 60}ms` }}
                className="min-w-[8.5rem] flex-none snap-start animate-rise rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 backdrop-blur-md md:min-w-0">
                <div className={cx("num text-[26px] leading-none md:text-4xl", t.tone)}><CountUp value={t.v} /></div>
                <small className="mt-1.5 block text-[12.5px] leading-snug text-white/75">{t.l}</small>
              </div>
            ))}
          </div>
          </div>
          {path !== "/" && <div className="h-5 md:hidden" />}
        </div>
      </header>

      <nav className="sticky top-0 z-30 hidden border-b border-line bg-bg/80 backdrop-blur-lg md:block" aria-label="Sections">
        <div className="mx-auto flex max-w-[1240px] gap-1 overflow-x-auto px-6 py-2.5 [scrollbar-width:none]">
          {DESK.map(([href, label]) => (
            <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}
              className={cx("flex-none whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-semibold transition-colors", on(href) ? "bg-ink text-bg" : "text-mute hover:bg-panel2 hover:text-ink")}>{label}</Link>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-[1240px] px-4 pt-5 pb-14 md:px-6 md:pt-8">
        {desk.message && <div className="mb-4 animate-pop rounded-2xl border border-accent/40 bg-accentsoft px-4 py-3 text-sm font-medium text-warn" role="status">{desk.message}</div>}
        {desk.mode === "loading" && <div className="grid gap-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-32 rounded-3xl" />)}</div>}
        {desk.mode === "error" && <div className="rounded-2xl bg-hotsoft px-4 py-3 text-sm text-hot">Could not load your data: {desk.err}. Reload the page to try again.</div>}
        {desk.mode === "ready" && <div key={path} className="animate-rise">{children}</div>}
      </main>

      <footer className="border-t border-line py-6 text-[13px] text-mute md:pb-10">
        <div className="mx-auto max-w-[1240px] px-4 md:px-6">This is a personal tracker, not investment advice and not a compliance approval. Your firm&apos;s policy and its compliance team decide what is allowed. Prices come from what you enter, import or sync. The Kite link is read-only and can never place orders.</div>
      </footer>

      <nav className="fixed inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom))] z-40 grid grid-cols-5 gap-1 rounded-[26px] border border-line bg-panel/85 p-1.5 shadow-[0_12px_40px_-10px_rgb(0_0_0/.35)] backdrop-blur-xl md:hidden" aria-label="Sections">
        {MOBILE.map(([href, label, d]) => {
          const cur = href === "/more" ? MORE.some((m) => path.startsWith(m)) : on(href);
          return (
            <Link key={href} href={href} aria-current={cur ? "page" : undefined}
              className={cx("relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11.5px] font-semibold transition-all duration-300",
                cur ? "bg-gradient-to-br from-brand to-brand2 text-onbrand shadow-[0_6px_16px_-6px_var(--brand)]" : "text-mute active:scale-95")}>
              <svg viewBox="0 0 24 24" className={cx("size-[21px] transition-transform duration-300", cur && "-translate-y-px scale-110")} fill="none" stroke="currentColor"
                strokeWidth={href === "/more" ? 3.2 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
              {label}
            </Link>
          );
        })}
      </nav>
      <Tour />
    </div>
  );
}
