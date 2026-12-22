import Link from "next/link";

const LINKS = [["/scorecard", "Scorecard", "How Claude's calls did against the Nifty", "🎯", "#10b981"], ["/ideas", "Ideas", "Your ideas and research for Claude to check", "💡", "#ec4899"], ["/research", "Research and IPOs", "A card for every stock you follow, and the IPO calendar", "🔬", "#0ea5e9"], ["/market", "Market", "Brief, notes and news sources", "🌐", "#f59e0b"], ["/upcoming", "Upcoming", "Unlock dates, results, dividends", "📅", "#6366f1"],
  ["/profile", "Profile and settings", "Risk, goals, sectors, your rules, theme, backup", "🧭", "#8b5cf6"]];
export default function More() {
  return <section>
    <p className="eyebrow mb-1">Everything else</p>
    <h2 className="mb-4 text-[22px] md:text-[26px]">More</h2>
    <div className="stagger grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
      {LINKS.map(([href, t, d, ic, c]) => (
        <Link key={href} href={href} className="group flex items-center gap-4 rounded-3xl border border-line bg-panel p-4 shadow-card transition-transform active:scale-[.98] md:hover:-translate-y-0.5">
          <span className="grid size-12 flex-none place-items-center rounded-2xl text-xl" style={{ background: `color-mix(in oklab, ${c} 18%, transparent)` }}>{ic}</span>
          <span className="flex-1"><b className="block font-display text-lg">{t}</b><span className="text-[13px] text-mute">{d}</span></span>
          <span className="text-mute transition-transform group-hover:translate-x-1">→</span>
        </Link>
      ))}
    </div>
  </section>;
}
