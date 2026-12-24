"use client";
import { useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/shell";
import { DEMO_CODE, startDemo, type Persona } from "@/lib/demo";
import { cx } from "@/components/ui";

type Step = "pick" | "login" | "code";

const PERSONAS: { id: Persona; name: string; who: string; shows: string[] }[] = [
  { id: "new", name: "Asha · new investor", who: "Works at a financial firm: every trade is pre-cleared and held at least 60 days.",
    shows: ["A long-term plan with exact buys to accept or reject", "Pre-clearance, 60-day locks and a trade limit", "Research cards and an IPO calendar", "A scorecard of Claude's past calls"] },
  { id: "pro", name: "Ravi · seasoned investor", who: "Trades freely, no firm rules. Has a large existing portfolio.",
    shows: ["Weekly review: what to add, trim or exit", "Claude's replies when he turns a call down", "Holdings and idle cash from Zerodha Kite", "Health check: what a market fall would cost"] },
  { id: "csv", name: "Meera · another broker", who: "Careful, long-term investor. Her shares are not with Zerodha.",
    shows: ["Uploading a holdings statement (CSV)", "A review tuned to low risk and dividends"] },
];

/** Fake QR: a fixed pattern, clearly labelled as a demo. */
function DemoQr() {
  const cells: [number, number][] = [];
  let seed = 7;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    seed = (seed * 9301 + 49297) % 233280;
    if (!finder && seed / 233280 > 0.55) cells.push([x, y]);
  }
  const finder = (x: number, y: number) => <g key={`${x}${y}`}><rect x={x} y={y} width="7" height="7" /><rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" /><rect x={x + 2} y={y + 2} width="3" height="3" /></g>;
  return (
    <svg viewBox="-1 -1 23 23" className="w-full" role="img" aria-label="Sample QR code (demo only)">
      <rect x="-1" y="-1" width="23" height="23" fill="#fff" />
      <g fill="#15172b">{cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}{finder(0, 0)}{finder(14, 0)}{finder(0, 14)}</g>
    </svg>
  );
}

export default function Demo() {
  const [step, setStep] = useState<Step>("pick");
  const [who, setWho] = useState<Persona>("new");
  const [err, setErr] = useState("");
  const p = PERSONAS.find((x) => x.id === who)!;

  return (
    <div className="hero relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div className="dots pointer-events-none absolute inset-0 -z-10" />
      <div className="pointer-events-none absolute -top-24 -right-20 -z-10 size-96 animate-blob rounded-full bg-[#fbbf24]/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 -z-10 size-96 animate-blob rounded-full bg-[#c084fc]/30 blur-3xl [animation-delay:-7s]" />
      <div className="w-full max-w-[460px] animate-rise">
        <div className="mb-6 flex items-center gap-3 text-white"><Logo className="size-12" />
          <div><h1 className="text-3xl">Trade desk</h1><p className="text-sm text-white/70">Interactive demo · sample data only</p></div></div>

        <ol className="mb-3 flex gap-1.5" aria-label="Demo steps">
          {(["pick", "login", "code"] as Step[]).map((s, i) => (
            <li key={s} className={cx("h-1.5 flex-1 rounded-full", (["pick", "login", "code"] as Step[]).indexOf(step) >= i ? "bg-accent" : "bg-white/25")} />
          ))}
        </ol>

        <div className="rounded-[28px] border border-line bg-panel p-6 shadow-2xl">
          {step === "pick" && <>
            <h2 className="mb-1 text-2xl">See what Trade desk does</h2>
            <p className="mute mb-4 text-sm">A personal trading desk: a plan you can stick to, every trade tracked from idea to fill, your firm&apos;s rules built in, and Claude checking in each morning. Pick a sample investor to explore.</p>
            <div className="grid gap-2.5">
              {PERSONAS.map((x) => (
                <button key={x.id} type="button" onClick={() => setWho(x.id)} aria-pressed={who === x.id}
                  className={cx("rounded-2xl border p-3.5 text-left transition", who === x.id ? "border-brand bg-brand/10 ring-2 ring-brand/30" : "border-line bg-panel2/60 hover:border-brand/50")}>
                  <b className="font-display text-lg">{x.name}</b>
                  <p className="mt-0.5 text-sm text-mute">{x.who}</p>
                  <ul className="mt-2 grid gap-0.5 text-[13px]">{x.shows.map((s) => <li key={s}>✓ {s}</li>)}</ul>
                </button>
              ))}
            </div>
            <button className="btn btn-pri mt-4 w-full" onClick={() => setStep("login")}>Continue to sign-in →</button>
            <p className="mt-3 text-center text-xs text-mute">Nothing you do in the demo is saved or sent anywhere. It resets when you close the tab.</p>
          </>}

          {step === "login" && <form onSubmit={(e) => { e.preventDefault(); setStep("code"); }}>
            <h2 className="mb-1 text-2xl">Step 1 · Password</h2>
            <p className="mute mb-4 text-sm">Each person signs in with their own username. In the demo the details are filled in for you.</p>
            <label className="mb-3 block text-[13px] font-semibold text-mute">Username<input className="mt-1.5 font-normal" value="demo" readOnly /></label>
            <label className="mb-3 block text-[13px] font-semibold text-mute">Password<input className="mt-1.5 font-normal" type="password" value="demo-password" readOnly /></label>
            <button className="btn btn-pri mt-1 w-full" type="submit" autoFocus>Sign in →</button>
            <button type="button" className="btn btn-sm mt-2 w-full" onClick={() => setStep("pick")}>← Back</button>
          </form>}

          {step === "code" && <form onSubmit={(e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("code") || "").replace(/\s/g, "");
            if (code !== DEMO_CODE) { setErr(`In the demo the code is always ${DEMO_CODE}.`); return; }
            startDemo(who); location.replace("/");
          }}>
            <h2 className="mb-1 text-2xl">Step 2 · Authenticator code</h2>
            <p className="mute mb-3 text-sm">A password alone never opens a real desk. The first time, you scan a QR code with Google Authenticator (or any authenticator app). After that you type the 6-digit code it shows each time you sign in, and the database only opens after the code.</p>
            <div className="mb-3 flex items-center gap-4 rounded-2xl bg-panel2 p-3">
              <div className="w-28 flex-none rounded-xl bg-white p-2"><DemoQr /></div>
              <p className="text-sm">This QR is a <b>sample</b>, don&apos;t scan it. For the demo, use code <b className="num rounded-lg bg-accentsoft px-1.5 py-0.5 tracking-widest">{DEMO_CODE}</b>.</p>
            </div>
            <label className="mb-3 block text-[13px] font-semibold text-mute">6-digit code<input className="num mt-1.5 text-center text-2xl tracking-[0.4em]" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus placeholder="······" /></label>
            {err && <p className="mb-3 animate-pop rounded-xl bg-hotsoft px-3 py-2 text-sm font-semibold text-hot" role="alert">{err}</p>}
            <button className="btn btn-pri w-full" type="submit">Verify and open {p.name.split(" ·")[0]}&apos;s desk →</button>
            <p className="mt-3 text-xs text-mute">On a real desk, a device stays signed in after its first two-step sign-in, until you sign out.</p>
          </form>}
        </div>
        <p className="mt-4 text-center text-sm text-white/80">Have an account? <Link className="font-semibold text-white underline" href="/login">Sign in</Link></p>
      </div>
    </div>
  );
}
