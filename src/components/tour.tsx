"use client";
import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDesk } from "@/lib/store";
import { demoName, endDemo, PERSONA_ORDER, startDemo, type Persona } from "@/lib/demo";
import { cx } from "./ui";

interface Step { path: string; title: string; body: string; find?: RegExp; /** Points at a data-tour element instead of a heading. */ mark?: string; tip?: string }

const RUNS = "Every Friday at 8 PM Claude does a full check, so the weekend is free to decide: is the plan on track, what to buy or sell next week (exact quantity and price range), reminders, and calendar alerts. Monday to Friday at 8:47 AM it writes a short market brief and keeps the plan current; Monday also catches anything new from the weekend. It posts in your chat only when something needs you: new money, a withdrawal coming up, a profile change, or real news on your stocks.";

const NEW: Step[] = [
  { path: "/", title: "Welcome to Asha's desk", body: "Asha works at a financial firm. Every trade needs pre-clearance from her employer and must be held at least 60 days. Trade desk keeps her plan, her trades and those rules in one place, on her phone. This tour walks through each part; everything you tap is sample data." },
  { path: "/", title: "Your day at a glance", find: /^Trade desk$/, body: "The header greets you and shows the numbers that matter: how many stocks are still in the 60-day lock, how many are free to sell, trades in progress, the next unlock date, and your return so far." },
  { path: "/", title: "Needs your attention", find: /Needs your attention/, body: "Anything waiting on you shows here first. NTPC was pre-cleared this morning, and approval lapses at the end of the day. Each card has a button for the next step.", tip: "Try it: tap “Order entered” on NTPC." },
  { path: "/", title: "Capital and withdrawals", find: /Capital for investing|Actual capital/, body: "How much money is in play: invested, planned to buy, set aside and spare. Asha added a ₹10,000 bonus yesterday and needs ₹8,000 for a car in a few weeks, so ₹2,000 is new money waiting to be planned. The next morning run folds both into the plan.", tip: "Try “Add money” or “Take out”." },
  { path: "/", title: "The plan", find: /^The plan$/, body: "One stable, long-horizon plan instead of daily noise. Each line has an exact quantity, entry price range, target and review level. “Plan updates” records every change and why, so nothing shifts silently. NIFTYBEES needs six more units, and its card warns that buying them locks the 68 she already owns again." },
  { path: "/", title: "Claude's morning runs", find: /Plan check/, body: RUNS },
  { path: "/", title: "Accept or reject", mark: "calls", body: "Every call has Accept and Reject buttons, and a rejection asks why. The next run reads the answers, drops what was rejected and adjusts to the reason. NTPC shows a call Asha accepted.", tip: "Try “Reject” on BEL and pick a reason." },
  { path: "/market", title: "Market brief", find: /Market brief/, body: "The weekday brief, with a note on any of your own stocks in the news. Below it, the market in detail: indices, sectors, what foreign and Indian funds bought or sold, and the dates ahead. You can keep your own journal too." },
  { path: "/trades", title: "Trade limit", find: /^Trade limit/, body: "Asha's firm allows 60 trades a quarter. The desk counts them for her, warns when few are left, and the plan is built to stay well inside the limit. The same stock bought twice in a day counts once." },
  { path: "/trades", title: "Trade pipeline", find: /^Buying$/, body: "Every trade moves through Planned → Pre-cleared → Order entered → Executed. Pre-clearance is valid for the same day only, so anything stuck from an earlier day is flagged. Executed buys become lots and start the 60-day clock.", tip: "Try moving BEL along, or tap “New trade”." },
  { path: "/holdings", title: "Holdings and the 60-day lock", find: /Lots and lock dates/, body: "A stock unlocks 60 days after its latest buy, so topping up locks the shares already held again. HDFCBANK shows it: six shares bought first, four more later, and all ten wait for the later date. The desk warns before a top-up and blocks sales until the date, so you never break the rule by accident. Each buy stays its own lot for tax. Closed trades show the return against the Nifty." },
  { path: "/holdings", title: "Connect Zerodha Kite", find: /Sync from Kite|Connected to Kite/, body: "A read-only link to Zerodha: it brings in live prices, today's fills and your idle cash. It can never place, change or cancel orders.", tip: "Try it: “Log in to Kite”, then “Sync now”, then “Add to desk” to record today's NTPC fill." },
  { path: "/health", title: "Portfolio health check", find: /What would you lose/, body: "How the money is spread across stocks and sectors, and what a market fall would cost. It also shows how much is still in the 60-day lock and could not be sold during the fall.", tip: "Tap a different fall to see the change." },
  { path: "/returns", title: "Returns vs Nifty 50", find: /Returns vs Nifty 50/, body: "How the portfolio is really doing: each buy's money is also put in the Nifty 50 on the same day, so you can see if picking stocks beats just buying the index. Drag across the chart for any day." },
  { path: "/returns", title: "Tax before you sell", find: /Tax if you sell/, body: "For every lot: short or long term, the tax if you sold today, and how much waiting until it turns long-term would save. A year summary exports to CSV for your ITR." },
  { path: "/scorecard", title: "Is Claude any good?", find: /Claude's scorecard/, body: "Every call is kept and measured against the Nifty 50, including the ones Asha rejected, so she can see how far to trust the next one. Calls under 30 days old are shown but not judged." },
  { path: "/ideas", title: "Ideas and research", find: /Ideas and watchlist/, body: "Ideas you want Claude to weigh. Attach a PDF or notes, even private research, and the next morning run checks it against public information and writes its take on the card. HAL shows a reviewed idea with a document; Tata Power is waiting for its first check.", tip: "Try “Attach PDF or notes” on an idea." },
  { path: "/research", title: "Research cards and IPOs", find: /^Research cards$/, body: "One card per stock on the desk: scores for quality, growth, valuation and market view, the key numbers, what analysts say, the risks and the next results date. The IPO calendar next to it lists open and coming issues with dates, the smallest bid and Claude's view.", tip: "Try “Open card” on HDFCBANK, then the “IPO calendar” tab." },
  { path: "/upcoming", title: "Upcoming dates", find: /^Upcoming$/, body: "Unlock dates, the day each lot turns long-term for tax, results and dividends. The same alerts go to a Google Calendar so your phone reminds you." },
  { path: "/profile", title: "Investor profile", find: /Investor profile/, body: "Risk appetite, horizon, goal, sectors you like or avoid, emergency fund, and notes. When it changes, the next morning run re-tunes the plan to match." },
  { path: "/profile", title: "Your rules", find: /^Your rules$/, body: "Pre-clearance on or off, minimum holding days, trades per quarter, max per stock, where your holdings come from, and your yearly compensation (it works out your tax regime and slab), on the same page as the profile. Family members can use the same app with their own login and their own rules." },
];
const PRO: Step[] = [
  { path: "/", title: "Welcome to Ravi's desk", body: "Ravi has traded for years, with no employer rules. He doesn't need a starter plan; he wants to manage what he owns and find better places for new money. Same app, different settings." },
  { path: "/", title: "Your day at a glance", find: /^Trade desk$/, body: "Without a holding rule, the header shows stocks held, current value, trades in progress and overall return instead of lock timers." },
  { path: "/", title: "Portfolio review", find: /^Portfolio review$/, body: "Every week Claude reviews each holding, lists only the ones that need action (Add, Trim or Exit) with a reason, sums up the rest in a line, flags concentration risk, and suggests tax-aware moves like booking losses against gains." },
  { path: "/", title: "He answers, Claude adapts", mark: "calls", body: "Every call has Accept and Reject buttons. Ravi turned down adding to Infosys because he had no spare cash; the next run read that and replied on the card.", tip: "Try “Accept” or “Reject” on ZEEL." },
  { path: "/", title: "Ideas that fit him", find: /Worth a look/, body: "New ideas picked for his profile (sectors he likes, risk and horizon), each with an entry range, target and suggested size." },
  { path: "/", title: "Capital", find: /Capital for investing|Actual capital/, body: "Money added or set aside to withdraw. After a Kite sync, idle cash in Zerodha counts as money to invest on its own, with nothing to type in." },
  { path: "/", title: "Claude's morning runs", find: /^Portfolio review$/, body: RUNS },
  { path: "/trades", title: "A simpler pipeline", find: /^Buying$/, body: "No pre-clearance here, so trades go Planned → Order entered → Executed." },
  { path: "/holdings", title: "Bring in holdings from Kite", find: /Sync from Kite|Connected to Kite/, body: "Sync compares Kite with the desk. Holdings missing from the desk can be added in one tap, marked with an approximate buy date that he can fix later.", tip: "Try it: “Log in to Kite”, “Sync now”, then “Add 1 missing holding”." },
  { path: "/health", title: "Portfolio health check", find: /What would you lose/, body: "How the money is spread: stocks above his limit, sectors against the Nifty 50, companies he owns twice through a fund, and what a market fall would cost.", tip: "Try −38%, a fall like early 2020." },
  { path: "/ideas", title: "His own research", find: /Ideas and watchlist/, body: "Ravi adds ideas from his own channel checks and attaches the notes. The weekly review reads them and says whether they hold up." },
  { path: "/research", title: "Research cards and IPOs", find: /^Research cards$/, body: "The numbers behind each call: scores, key figures, analyst targets, risks and the next results date. Cards older than four weeks are marked. The IPO calendar next to it shows what is open, what is coming and Claude's view.", tip: "Try “Open card” on SRF, then the “IPO calendar” tab." },
  { path: "/returns", title: "Beating the index?", find: /Returns vs Nifty 50/, body: "Ravi's portfolio against the same money in the Nifty 50, with yearly XIRR for both. Below it, the tax on each holding if sold today, and the gains booked this financial year." },
  { path: "/scorecard", title: "Is Claude any good?", find: /Claude's scorecard/, body: "How each past call did against the Nifty 50. A Buy is right if the stock beat the index, an Exit if it lagged. Ravi can compare the calls he followed with the ones he rejected." },
  { path: "/profile", title: "Investor profile", find: /Investor profile/, body: "His profile steers the review: sectors he likes, what to avoid, risk and horizon, and notes like “prefer fewer, bigger positions”." },
];

const CSV: Step[] = [
  { path: "/", title: "Welcome to Meera's desk", body: "Meera is a careful, long-term investor. Her shares are not with Zerodha, so there is nothing to connect. She uploads the holdings statement her broker gives her, and gets the same weekly review as everyone else." },
  { path: "/", title: "Portfolio review", find: /^Portfolio review$/, body: "Tuned to her profile: low risk and steady dividends. Only the holdings that need something are listed, and the biggest risk is spelled out in a line." },
  { path: "/", title: "Accept or reject", mark: "calls", body: "Meera accepted selling Hindustan Unilever last week and placed the order with her own broker. The next review takes her answers into account.", tip: "Try “Reject” on ITC and pick a reason." },
  { path: "/holdings", title: "Upload a statement", find: /Update from your statement/, body: "Any broker's holdings statement works, saved as CSV. It is read on the phone and compared with the desk: new shares are added, prices are refreshed, and anything sold is pointed out. Company names and ISINs are matched to the right stock, and mutual funds are left out.", tip: "Tap “Try a sample statement”: it adds NTPC and spots the Hindustan Unilever sale." },
  { path: "/health", title: "Portfolio health check", find: /What would you lose/, body: "Sectors against the Nifty 50, stocks above her limit, companies she owns twice through a fund, and what a market fall would cost. Hers falls less than the market.", tip: "Scroll up to see the warning about household goods." },
  { path: "/research", title: "Research cards and IPOs", find: /^Research cards$/, body: "The numbers behind each call: scores, key figures, analyst targets, risks and the next results date. The IPO calendar next to it shows what is open and Claude's view.", tip: "Try “Open card” on NTPC." },
  { path: "/returns", title: "Returns and tax", find: /Returns vs Nifty 50/, body: "Her portfolio against the same money in the Nifty 50, then the tax on each holding if she sold today. Statements don't say when shares were bought, so dates are marked approximate until she corrects them." },
  { path: "/scorecard", title: "Is Claude any good?", find: /Claude's scorecard/, body: "Every past call against the Nifty 50 over the same days, including the ones she turned down." },
  { path: "/profile", title: "Investor profile", find: /Investor profile/, body: "Low risk, dividends, five years or more, no metals or real estate. Lower on the page, “Holdings come from” switches between the Kite sync and statement upload." },
];
const TOURS: Record<Persona, Step[]> = { new: NEW, pro: PRO, csv: CSV };
const NEXT_UP: Record<Persona, string> = {
  new: "Asha is a new investor with employer rules: see the plan, pre-clearance and 60-day locks.",
  pro: "Ravi is a seasoned investor with no firm rules: see how the same app gives him a portfolio review instead.",
  csv: "Meera's broker has no sync: see how a holdings statement keeps her desk up to date.",
};

const KEY = "td-tour";
const find = ({ find: re, mark }: Step) => {
  if (mark) return document.querySelector<HTMLElement>(`[data-tour="${mark}"]`);
  if (!re) return null;
  const el = [...document.querySelectorAll<HTMLElement>("h1,h2,h3,.eyebrow,header span")].find((e) => !e.closest("aside") && re.test((e.textContent || "").trim()));
  return el?.closest<HTMLElement>("header, section, .panel") || el || null;
};

export function DemoBar() {
  const { demo, signOut } = useDesk();
  if (!demo) return null;
  return (
    <div className="relative z-30 flex items-center justify-center gap-3 bg-accent px-3 py-1.5 text-center text-[13px] font-semibold text-[#15172b]">
      <span>Demo · {demoName(demo)}&apos;s sample desk · nothing is saved</span>
      <button className="underline" onClick={() => void signOut()}>Exit demo</button>
    </div>
  );
}

export function Tour() {
  const { demo } = useDesk();
  const router = useRouter();
  const path = usePathname();
  const [st, setSt] = useState({ i: 0, open: true });
  const steps = TOURS[demo || "new"];
  const s = steps[Math.min(st.i, steps.length - 1)];
  const last = st.i >= steps.length - 1;

  useEffect(() => { try { const v = sessionStorage.getItem(KEY); if (v) setSt(JSON.parse(v)); } catch {} }, []);
  const save = (v: typeof st) => { setSt(v); try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

  const show = useCallback((step: Step) => {
    const go = () => {
      const el = find(step);
      if (!el) return false;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.remove("tour-glow"); void el.offsetWidth; el.classList.add("tour-glow");
      setTimeout(() => el.classList.remove("tour-glow"), 2600);
      return true;
    };
    if (path !== step.path) router.push(step.path);
    let n = 0; const tick = () => { if (!go() && n++ < 20) setTimeout(tick, 150); };
    setTimeout(tick, path !== step.path ? 350 : 0);
  }, [path, router]);

  if (!demo) return null;
  const goTo = (i: number) => { save({ i, open: true }); show(steps[i]); };
  const other = PERSONA_ORDER[(PERSONA_ORDER.indexOf(demo) + 1) % PERSONA_ORDER.length];

  if (!st.open) return (
    <button onClick={() => save({ ...st, open: true })}
      className="fixed right-4 bottom-[calc(104px+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-full bg-[#15172b] px-4 py-2.5 text-sm font-semibold text-white shadow-2xl md:bottom-6">
      <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] text-[#15172b]">?</span>Tour · {st.i + 1}/{steps.length}
    </button>
  );
  return (
    <aside aria-label="Demo tour" className="fixed inset-x-3 bottom-[calc(100px+env(safe-area-inset-bottom))] z-40 animate-pop rounded-3xl border border-line bg-panel p-4 shadow-2xl md:inset-x-auto md:right-6 md:bottom-6 md:w-[400px]">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="eyebrow flex-1">Tour · {st.i + 1} of {steps.length}</span>
        <button className="btn btn-sm" onClick={() => save({ ...st, open: false })} aria-label="Minimise tour">Hide</button>
      </div>
      <div className="mb-2 flex gap-1" aria-hidden>{steps.map((_, i) => <i key={i} className={cx("h-1 flex-1 rounded-full", i <= st.i ? "bg-brand" : "bg-panel2")} />)}</div>
      <h3 className="font-display text-xl">{s.title}</h3>
      <p className="mt-1 text-sm leading-relaxed">{s.body}</p>
      {s.tip && <p className="mt-2 rounded-xl bg-accentsoft px-3 py-2 text-[13px] font-semibold">{s.tip}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="btn btn-sm" disabled={st.i === 0} onClick={() => goTo(st.i - 1)}>← Back</button>
        {(s.find || s.mark || path !== s.path) && <button className="btn btn-sm" onClick={() => show(s)}>Show me</button>}
        <span className="flex-1" />
        {last
          ? <button className="btn btn-sm btn-pri" onClick={() => { endDemo(); startDemo(other); location.replace("/"); }}>Try {demoName(other)}&apos;s desk →</button>
          : <button className="btn btn-sm btn-pri" onClick={() => goTo(st.i + 1)}>Next →</button>}
      </div>
      {last && <p className="mt-2 text-xs text-mute">{NEXT_UP[other]}</p>}
    </aside>
  );
}
