# Trade desk

**A calm, mobile-first trading desk for investors who trade under compliance rules, or who just want a plan they can stick to.**

### ▶ [Try the live demo](https://tradinghelper-nu.vercel.app/demo)

No account needed. The demo walks you through the two-step sign-in (use code **`123456`**), then a guided tour of three sample investors. Everything runs on made-up data in your browser and nothing is saved.

![Home with the guided tour, the long-term plan, and a portfolio review in dark mode](docs/screenshots/hero.png)

---

## Contents

- [Why this exists](#why-this-exists)
- [What it does](#what-it-does)
- [How it is built](#how-it-is-built)
- [Security](#security)
- [Design](#design)
- [Thinking and trade-offs](#thinking-and-trade-offs)
- [Project structure](#project-structure)
- [Run it yourself](#run-it-yourself)
- [License](#license)
- [Disclaimer](#disclaimer)

---

## Why this exists

Many people who work in finance can't trade freely. Every trade has to be **pre-cleared** with compliance (approval is often valid for that day only), and anything bought has to be **held for a minimum period**, commonly 60 days, before it can be sold. Brokerage apps know nothing about these rules, so it's easy to:

- place an order after the clearance has expired,
- try to sell shares that are still locked,
- forget that buying more of a stock restarts the clock for the shares already held,
- lose track of what unlocks when, or when gains turn long-term for tax,
- react to daily noise instead of following a plan.

Trade desk sits next to the broker (Zerodha Kite in this case) and keeps all of that in one place. It also works for an experienced trader with **no rules at all**: the same app switches to a portfolio-review mode for them.

## What it does

### Two kinds of investor, one app

| | New investor with rules ("Asha" in the demo) | Seasoned trader, no rules ("Ravi" in the demo) |
| --- | --- | --- |
| Home | A **long-term plan**: what to buy, how much, entry range, target, why | A **portfolio review**: Hold / Add / Trim / Exit call on each holding, plus new ideas |
| Trades | Planned → **Pre-cleared** → Order entered → Executed | Planned → Order entered → Executed |
| Selling | Only once 60 days have passed since the latest buy of that stock, first-in first-out | Any time |
| Morning notes | Plan check-ins: is the plan on track, what to do today | Brief on the symbols they hold |

A third sample investor, "Meera", keeps her shares with a broker that has no sync: she uploads a holdings statement instead and gets the same review.

Each user picks their situation in a short first-login onboarding. The rules are settings, not code paths, so the hold period and clearance validity can be changed any time.

### Features

| Area | What you get |
| --- | --- |
| **Home** | Greeting, key numbers (locked stocks, free to sell, trades in progress, next unlock, overall return), "Needs your attention" cards, capital, the plan or review, and the next 30 days |
| **Capital** | Add money or plan a withdrawal with a target date. The next morning's plan folds new money in, or shrinks to free cash by the date, picking sells that are past the lock with the least tax. With Kite linked, shows *actual* capital = invested + idle cash in the broker, and nudges you to fund the gap |
| **Trade limit** | For firms that cap how often staff can trade: counts trades this quarter, shows how many are left and warns near the limit |
| **Trades** | A board for buys and sells that moves each trade through its stages. Executed buys create lots; executed sells close lots FIFO and are blocked while locked. Trades left open past their same-day clearance are flagged |
| **Holdings** | A dashboard: current value, invested, overall and today's P&L, booked P&L, what is free to sell, and an allocation bar. Each stock shows when it was bought, its P&L, weight and today's move. A stock unlocks as a whole, counted from its latest buy; every buy is its own lot with its short-to-long-term tax date. Record buys by hand, import a broker tradebook CSV, or sync from Kite. With any other broker, upload the holdings statement as CSV: it is read on the device, matched to the right stocks and compared with the desk. Closed trades are compared with the Nifty over the same period |
| **Health check** | Opens from Holdings. Stocks above your limit, sector weights against the Nifty 50 (index funds are split into what they hold), companies you own twice, and an estimate of what a 10% to 60% market fall would cost, including how much is locked |
| **Ideas** | Your own ideas with thesis, entry, target and stop. Attach a PDF or notes as evidence (even private research): the text is read on the device and saved privately with the idea, and the next morning run checks it against public information and writes its verdict on the card |
| **Research cards** | One card for every stock you hold, plan, have an idea on or follow: quality, growth, valuation and market-view scores, key numbers, analyst view, risks, how the levels were set, a one-year price chart and the next results date. Ask for a new or fresh card and the next morning run writes it |
| **IPO calendar** | Open, coming, closed and just-listed issues on a three-week timeline, with price band, smallest bid, how much is existing owners selling, and Claude's view with reasons. Plan an application in one tap; desks with rules see the pre-clearance step and how long allotted shares stay locked |
| **Returns** | Your portfolio against the *same money put in the Nifty 50 on the same days*, as a chart and as yearly XIRR for both, from daily closing prices |
| **Scorecard** | How each of Claude's calls did against the Nifty 50 over the same days, including the ones you rejected. Buys count from the first close inside their range, repeats count once, and nothing is judged before 30 days |
| **Tax** | For every lot: short or long term, the estimated tax if sold today, and what waiting until it turns long-term would save. Losses are set off the way the law allows, the ₹1.25 lakh long-term allowance is tracked, and each financial year exports to CSV for the ITR |
| **Upcoming** | Automatic unlock and long-term-tax dates, plus results, dividends and splits |
| **Market** | The morning market brief, a detailed view (indices, sectors, fund flows, dates ahead), your own journal notes, and links to the usual research sites |
| **Profile and settings** | Risk appetite, horizon, goal, sectors to favour or avoid, emergency fund, monthly top-up, plus your rules (pre-clearance, hold days, tax slab), theme and backup. When the profile changes, the next morning run re-tunes the plan |
| **Kite sync** | Read-only. Pulls holdings, today's fills (at the real average price), positions, last prices and idle cash. It can never place an order |
| **Look and feel** | Light and dark themes, a bottom tab bar and bottom-sheet forms on phones, a wider layout on desktop |

![Capital with a planned withdrawal, the trade pipeline, and the read-only Kite sync](docs/screenshots/features.png)

### The trade pipeline

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Planned: plan or review\nsays "buy now"
    Planned --> PreCleared: approval from compliance\n(valid same day)
    PreCleared --> OrderEntered: order placed in Kite\n(by the person, not the app)
    OrderEntered --> Executed: filled
    Executed --> [*]: buy creates a lot,\nsell closes lots FIFO
    Planned --> Cancelled
    PreCleared --> Cancelled: clearance expired
    OrderEntered --> Cancelled
    state "Pre-cleared" as PreCleared
    state "Order entered" as OrderEntered
```

For a user without the pre-clearance rule the "Pre-cleared" stage is skipped.

### The morning runs

The app itself has no AI inside it. Scheduled Claude agents read each user's desk and write back:

- **Friday 8 PM, plan check** (or full portfolio review for the rule-free user): is the plan on track, re-tune it if capital, withdrawals or the investor profile changed, concrete calls with price, quantity and hold period.
- **Monday to Friday 8:47 AM, daily brief**: a short, sourced market note, and only the changes that matter for what you hold. Monday's run also catches anything that changed over the weekend. Quiet days stay quiet.
- **Accept or reject**: every call, suggested idea and idea review has Accept and Reject buttons (a rejection asks why). The next run reads the answers, stops repeating rejected calls, and pivots based on the reason.

The plan is deliberately **stable**. A daily run is not allowed to rewrite it on a whim; it only changes when something real changes (new money, a withdrawal, a new profile, a broken thesis), and every change is logged under "Plan updates" with the reason.

## How it is built

### Architecture

```mermaid
flowchart LR
    subgraph Phone["Phone or laptop browser"]
        UI["Next.js app<br/>React 19 + Tailwind 4"]
    end

    subgraph Vercel["Vercel"]
        Proxy["proxy.ts<br/>session refresh, 2FA gate,<br/>demo routing"]
        Pages["App Router pages<br/>(desk), /login, /mfa, /demo"]
        API["API routes<br/>/api/kite/* · /api/market/history"]
    end

    subgraph Supabase["Supabase"]
        Auth["Auth<br/>password + TOTP (aal2)"]
        DB[("Postgres<br/>items table<br/>row-level security")]
        RT["Realtime"]
    end

    Kite["Zerodha Kite Connect<br/>(read-only)"]
    Prices["Daily closing prices<br/>(NSE stocks, Nifty 50)"]

    subgraph Agent["Scheduled Claude agent"]
        Runs["Weekday morning runs"]
    end
    Cal["Google Calendar"]

    UI --> Proxy --> Pages
    UI -- "supabase-js<br/>(user's own JWT)" --> Auth
    UI -- "read / write own rows" --> DB
    RT -- "live updates" --> UI
    UI --> API
    API -- "holdings, trades,<br/>positions, margins" --> Kite
    API -- "history for Returns" --> Prices
    Runs -- "read desk,<br/>write plan / review / brief" --> DB
    Runs -- "fills and prices" --> Kite
    Runs -- "unlock and tax dates" --> Cal
```

### Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 | One codebase for phone and desktop, typed domain rules, fast iteration on looks |
| Hosting | Vercel | Deploys on every push to `main`, server routes for Kite live next to the pages |
| Auth and data | Supabase (Auth, Postgres, Realtime) via `@supabase/ssr` | Real sign-in with TOTP, row-level security, and live sync between phone and laptop, on the free tier |
| Broker | Zerodha Kite Connect (Personal API) | Free, read-only access to holdings, fills and funds |
| Analysis | Claude, as a scheduled agent | Writes plan checks and briefs straight into the user's rows; no API key in the app |
| Fonts | Inter and Space Grotesk, self-hosted via Fontsource | No third-party font requests, works with a strict CSP |

### Data model

Everything a user owns is a row in one table:

```sql
items (user_id uuid, id text, type text, data jsonb, updated_at timestamptz)
-- primary key (user_id, id); RLS: user_id = auth.uid() AND two-step sign-in
```

One JSON document per item keeps the schema tiny and lets the app and the morning runs evolve without migrations. The `type` column says what the document is:

| `type` | Holds |
| --- | --- |
| `settings` | Hold days, clearance validity, max % per stock, whether pre-clearance applies, experience level |
| `prefs` | The investor profile |
| `capital` | Money added, or a planned withdrawal with a target date |
| `plan` | Vision, horizon, budget, plan items (qty, entry range, target, thesis) and a change log |
| `idea` / `doc` | An idea with its thesis, levels and Claude's review, and the text of a document attached to it |
| `clr` | A trade moving through the pipeline |
| `lot` / `sell` | An executed buy (one lot each) and a realised sale matched to its lot |
| `px` | Last known price for a symbol |
| `event` | A dated item: unlock, tax date, results, dividend |
| `note` | Journal entry |
| `research` | A research card for one stock: scores, numbers, analyst view, risks, results date. `ask` requests a fresh check |
| `ipos` | The IPO calendar, refreshed by the runs |
| `call` | A copy of each call as it was first made, for the scorecard (the runs overwrite the latest review) |
| `decision` | An accept or reject answer to a call, with the reason |
| `advice` / `brief` | The latest plan check or portfolio review, and the latest daily brief, written by the morning runs |

The business rules (lock dates, FIFO matching, what is free to sell, capital maths, pipeline stages) live in one pure module, [`src/lib/domain.ts`](src/lib/domain.ts), so the screens stay thin.

## Security

Real portfolio data lives here, so the app is locked down in layers:

```mermaid
sequenceDiagram
    actor U as User
    participant A as App (Vercel)
    participant S as Supabase Auth
    participant D as Postgres (RLS)

    U->>A: username + password
    A->>S: sign in
    S-->>A: session at aal1 (password only)
    A->>U: redirect to /mfa
    U->>A: 6-digit code from authenticator app
    A->>S: verify TOTP
    S-->>A: session at aal2
    U->>D: read / write items
    D-->>U: only rows where user_id = auth.uid() and aal = aal2
```

- **Two-step sign-in.** Password, then a TOTP code from an authenticator app. The first sign-in enrols the device with a QR code.
- **Enforced in the database, not just the UI.** A restrictive RLS policy rejects any request whose token is not `aal2`, so a stolen password alone can't read a single row. Each user only ever sees their own rows.
- **No public sign-ups.** Accounts are created by the owner in Supabase.
- **The proxy gates every page.** Signed-out visitors go to `/login`, half-signed-in ones to `/mfa`; API routes answer 401 until the second step is done.
- **Trusted devices.** After the two-step sign-in a device stays signed in until you sign out, so daily use is one tap. A new device always needs the password and a fresh code.
- **Strict headers** on every response: Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `nosniff`, no referrer, a locked-down Permissions-Policy, COOP, `noindex`, and no caching of pages.
- **Kite is read-only.** The app calls only read endpoints. The OAuth login carries a state cookie checked on return, the access token sits in an httpOnly cookie, and the API key and secret are server-only environment variables. Each user can have their own Kite app.
- **No secrets in the repo.** The Supabase URL and publishable key in the code are public values by design; everything they can reach is guarded by RLS and the 2FA policy above.
- **The demo is sealed off.** `/demo` never touches the database: the proxy returns 401 for every API call in demo mode and the sample data lives in `sessionStorage`.

## Design

The theme is called **Night market**: a deep indigo brand colour with a warm marigold accent, a warm paper background in light mode and deep ink in dark mode.

- **Phone first.** It is mostly used on a phone at the office, so there's a floating bottom tab bar (Home, Holdings, Returns, Trades, More), bottom-sheet forms, large tap targets, and numbers you can read at a glance. On a laptop it opens up into a wider layout with top tabs.
- **One question per screen.** Home answers "what do I need to do today?"; every other tab answers one thing.
- **Plain language.** "Free to sell on 4 Jan" rather than "T+60 lock". Calls say what to do, how much, at what price, and why, in one line.
- **Status by colour and shape.** Pills for pipeline stages, a glow on cards that need attention, green and red only for money.
- **Small moments of delight.** A gradient hero with the day's greeting, numbers that count up, gentle transitions, and a light/dark toggle that remembers your choice.

<p align="center">
  <img src="docs/screenshots/desktop.png" width="760" alt="Desktop layout" />
</p>

## Thinking and trade-offs

- **A stable plan beats daily noise.** The first version re-ran a full analysis every morning and the calls kept shifting. The plan is now set once against a horizon and only changes for a real reason, with a written log. Daily runs report; they don't re-decide.
- **Build the rules in, don't remind about them.** You can't move a trade to "Order entered" without passing "Pre-cleared", and you can't sell a stock that is still locked. Clearance expiry and unlock dates are computed, not remembered.
- **Pre-clearance happens outside the app.** Compliance approval comes from a separate work system. The app only records that it happened and when, instead of pretending to integrate with something it shouldn't touch.
- **The app never trades.** Kite access is read-only by design, and orders are always placed by the person in Kite. That keeps the blast radius small and the compliance story simple.
- **One app, rules as settings.** A seasoned trader with no restrictions uses the same code with different settings (no clearance, zero hold days) and gets a portfolio review instead of a starter plan. No fork to maintain.
- **One flexible table.** A single `items` table with JSON documents kept the backend tiny while features changed almost daily. RLS on one table is easy to reason about.
- **Real capital, not just entered capital.** The plan is sized on money the user says they've set aside, but the home card shows what's actually in the broker, so a funding gap is visible.
- **Real fill prices.** Prices typed into the pipeline are replaced by Kite's average fill price on sync, so returns and tax dates use what actually happened.
- **AI outside the app.** The analysis runs as a scheduled agent with database access, not as an API key shipped to the browser. The app just renders what it wrote.
- **Benchmark with the same money.** Comparing a percentage return with the Nifty's percentage over a fixed period flatters or punishes you depending on when money went in. Instead every buy is mirrored into the Nifty on the same day, so the two lines always hold the same rupees.
- **A demo you can't break.** The public demo uses sample investors and sample numbers in the browser only, with a practice 2FA step, so anyone can see the full product without an account or any risk to real data.

## Project structure

```
.
├── src/
│   ├── app/
│   │   ├── (desk)/            # signed-in screens: home, holdings, returns, scorecard, trades,
│   │   │                      # ideas, market, upcoming, profile and settings, more
│   │   ├── api/kite/          # read-only Kite Connect: login, callback, sync, logout
│   │   ├── api/market/        # closing prices for Returns, sectors and betas for the health check
│   │   ├── demo/              # public demo entry with practice 2FA
│   │   ├── login/  mfa/       # password sign-in, then TOTP enrol / verify
│   │   ├── layout.tsx  globals.css  icon.svg
│   ├── components/            # shell, widgets, forms, sheets, Kite panel, tour, theme
│   ├── lib/
│   │   ├── domain.ts          # rules: locks, FIFO, capital, stages (pure functions)
│   │   ├── research.ts        # research cards and IPO stages
│   │   ├── returns.ts         # portfolio vs Nifty 50 and XIRR
│   │   ├── health.ts          # sector weights, concentration, overlap, market-fall test
│   │   ├── sectors.ts         # NSE sector map and Nifty 50 weights (dated)
│   │   ├── scorecard.ts       # keeps each call and scores it against the Nifty 50
│   │   ├── tax.ts             # STCG / LTCG estimates and the ITR export
│   │   ├── extract.ts         # reads text from attached PDFs in the browser
│   │   ├── store.tsx          # data provider: Supabase + realtime, demo mode
│   │   ├── demo.ts            # sample investors for the demo
│   │   ├── csv.ts             # broker tradebook import
│   │   ├── kite/              # server helpers and types for Kite
│   │   └── supabase/          # browser client and public config
│   └── proxy.ts               # auth, 2FA and demo gate for every request
├── supabase/
│   ├── migrations/            # items table + RLS, two-step sign-in policy
│   └── config.jsonc           # local Supabase settings
├── public/robots.txt
├── docs/screenshots/          # images in this README (demo data)
├── next.config.ts             # security headers and CSP
├── .env.example
└── LICENSE
```

## Run it yourself

You'll need Node 20+, a free [Supabase](https://supabase.com) project, and optionally a [Kite Connect](https://developers.kite.trade) Personal app.

```bash
git clone https://github.com/pixmania2/TradingHelper.git
cd TradingHelper
npm install
cp .env.example .env.local   # fill in your Supabase URL and publishable key
npm run dev                  # http://localhost:3000  (demo at /demo)
```

**Database.** Apply the migrations with the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

Then in the Supabase dashboard turn on TOTP multi-factor auth, turn off public sign-ups, and add users by hand. A username like `asha` signs in as `asha@tradedesk.local`.

**Kite (optional).** Create a Kite Connect Personal app with the redirect URL `https://<your-domain>/api/kite/callback`, then set these as server-only environment variables (in Vercel, *Settings → Environment Variables*):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable key |
| `KITE_API_KEY`, `KITE_API_SECRET` | Shared Kite app |
| `KITE_API_KEY_<USERNAME>`, `KITE_API_SECRET_<USERNAME>` | Optional per-user Kite app, e.g. `KITE_API_KEY_RAVI` |

Never commit a database password, service-role key or Kite secret.

**Checks.**

```bash
npm run typecheck
npm run build
```

## License

[MIT](LICENSE) © 2026 Hardik Agrawal

## Disclaimer

This is a personal project, not investment advice. The sample investors, holdings and calls in the demo and screenshots are made up. Always check prices and rules with your broker and your compliance team before you trade.
