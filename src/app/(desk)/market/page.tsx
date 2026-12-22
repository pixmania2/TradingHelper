"use client";
import { useDesk } from "@/lib/store";
import { all } from "@/lib/domain";
import { fds } from "@/lib/format";
import type { Note } from "@/lib/types";
import { useActions } from "@/components/actions";
import { BriefDetailSection } from "@/components/brief-detail";
import { BriefSection } from "@/components/widgets";
import { Grid, Section } from "@/components/ui";

const LINKS = [
  ["NSE corporate announcements", "https://www.nseindia.com/companies-listing/corporate-filings-announcements", "Filings, results, orders"],
  ["NSE event calendar", "https://www.nseindia.com/companies-listing/corporate-filings-event-calendar", "Board meetings and results dates"],
  ["NSE corporate actions", "https://www.nseindia.com/companies-listing/corporate-filings-actions", "Dividends, splits, bonuses"],
  ["Zerodha Pulse", "https://pulse.zerodha.com/", "Indian market news in one feed"],
  ["Zerodha Console", "https://console.zerodha.com/", "Tradebook, P&L and tax reports"],
  ["Kite", "https://kite.zerodha.com/", "Place your cleared trades"],
  ["Screener", "https://www.screener.in/", "Financials, concalls, screens"],
  ["Moneycontrol markets", "https://www.moneycontrol.com/stocksmarketsindia/", "Live indices and news"],
  ["ET Markets", "https://economictimes.indiatimes.com/markets", "News and sector stories"],
  ["RBI press releases", "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx", "Policy and rate decisions"],
  ["NSE FII/DII activity", "https://www.nseindia.com/reports/fii-dii", "Who is buying and selling"],
  ["Varsity by Zerodha", "https://zerodha.com/varsity/", "Free lessons on investing"],
];

export default function Market() {
  const { items } = useDesk();
  const act = useActions();
  const notes = all<Note>(items, "note").sort((a, b) => (a.date < b.date ? 1 : -1));
  return <>
    <Grid>
      <BriefSection />
      <Section eyebrow="Your journal" title="My notes" action={<button className="btn btn-pri" onClick={() => act.note()}>Add note</button>}>
        <div className="panel">{notes.length ? notes.map((n) => (
          <div key={n.id} className="grid grid-cols-[5.2em_minmax(0,1fr)] gap-3 border-b border-line py-2.5 last:border-0">
            <div className="font-display font-bold">{fds(n.date)}</div>
            <div><p className="whitespace-pre-wrap">{n.text}</p>
              <div className="mt-1.5 flex gap-2"><button className="btn btn-sm" onClick={() => act.note(n)}>Edit</button><button className="btn btn-sm" onClick={() => act.remove(n)}>Delete</button></div></div>
          </div>
        )) : <p className="mute p-1">Write down what moved the market and what you think it means. Re-reading these is how you learn your own patterns.</p>}</div>
      </Section>
    </Grid>
    <BriefDetailSection />
    <Section eyebrow="Open in a new tab" title="Sources">
      <div className="stagger grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]">
        {LINKS.map(([t, u, d]) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="group block rounded-2xl border border-line bg-panel px-4 py-3.5 shadow-card transition-[transform,border-color] hover:border-brand/50 md:hover:-translate-y-0.5"><b className="flex items-center justify-between">{t}<span className="text-mute transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span></b><span className="text-[13px] text-mute">{d}</span></a>)}
      </div>
    </Section>
  </>;
}
