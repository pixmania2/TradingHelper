"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { Logo } from "@/components/shell";

type Step = { kind: "loading" } | { kind: "enroll"; id: string; qr: string; secret: string } | { kind: "verify"; id: string };

/** Second step of sign-in: a 6-digit code from an authenticator app. Set up once per user. */
export default function Mfa() {
  const [step, setStep] = useState<Step>({ kind: "loading" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === "aal2") return location.replace("/");
      const { data, error } = await sb.auth.mfa.listFactors();
      if (error) return setErr(error.message);
      const ready = data.totp.find((f) => f.status === "verified");
      if (ready) return setStep({ kind: "verify", id: ready.id });
      // Clear half-finished set-ups, then start a fresh one.
      for (const f of data.all.filter((f) => f.status !== "verified")) await sb.auth.mfa.unenroll({ factorId: f.id });
      const en = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Trade desk " + new Date().toISOString().slice(0, 10) });
      if (en.error) return setErr(en.error.message);
      setStep({ kind: "enroll", id: en.data.id, qr: en.data.totp.qr_code, secret: en.data.totp.secret });
    })();
  }, []);

  const submit = async (code: string) => {
    if (step.kind === "loading") return;
    setBusy(true); setErr("");
    const { error } = await supabase().auth.mfa.challengeAndVerify({ factorId: step.id, code: code.replace(/\s/g, "") });
    if (error) { setErr(error.message.includes("Invalid") ? "That code didn't match. Check the time on your phone and try the newest code." : error.message); setBusy(false); return; }
    try { localStorage.setItem("td-last-active", String(Date.now())); } catch {}
    location.replace("/");
  };

  return (
    <div className="hero relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div className="dots pointer-events-none absolute inset-0 -z-10" />
      <div className="w-full max-w-[420px] animate-rise">
        <div className="mb-6 flex items-center gap-3 text-white"><Logo className="size-12" /><div><h1 className="text-3xl">Trade desk</h1><p className="text-sm text-white/70">Two-step sign-in</p></div></div>
        <form className="rounded-[28px] border border-line bg-panel p-6 shadow-2xl" onSubmit={(e) => { e.preventDefault(); void submit(String(new FormData(e.currentTarget).get("code") || "")); }}>
          {step.kind === "loading" && !err && <p className="mute">Checking…</p>}
          {step.kind === "enroll" && <>
            <h2 className="mb-2 text-2xl">Set up your authenticator</h2>
            <p className="mute mb-4 text-sm">Scan this with Google Authenticator, Microsoft Authenticator or 1Password, then type the 6-digit code it shows. You only do this once.</p>
            <div className="mx-auto mb-3 w-48 rounded-2xl bg-white p-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={step.qr} alt="QR code for your authenticator app" className="w-full" /></div>
            <details className="mb-4 text-sm"><summary className="cursor-pointer font-semibold text-brand">Can&apos;t scan? Enter this key</summary><code className="mt-2 block break-all rounded-xl bg-panel2 p-2 text-xs">{step.secret}</code></details>
          </>}
          {step.kind === "verify" && <>
            <h2 className="mb-2 text-2xl">Enter your code</h2>
            <p className="mute mb-4 text-sm">Open your authenticator app and type the 6-digit Trade desk code.</p>
          </>}
          {step.kind !== "loading" && <>
            <label className="mb-3 block text-[13px] font-semibold text-mute">6-digit code<input className="num mt-1.5 text-center text-2xl tracking-[0.4em]" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus /></label>
            <button className="btn btn-pri mt-1 w-full" type="submit" disabled={busy}>{busy ? "Checking…" : "Verify →"}</button>
          </>}
          {err && <p className="mt-3 animate-pop rounded-xl bg-hotsoft px-3 py-2 text-sm font-semibold text-hot" role="alert">{err}</p>}
          <button type="button" className="btn btn-ghost btn-sm mt-3 w-full" onClick={async () => { await supabase().auth.signOut(); location.replace("/login"); }}>Use a different account</button>
        </form>
      </div>
    </div>
  );
}
