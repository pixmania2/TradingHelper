"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { endDemo } from "@/lib/demo";
import { supabase } from "@/lib/supabase/client";
import { toEmail } from "@/lib/supabase/config";
import { Logo } from "@/components/shell";

export default function Login() {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { endDemo(); }, []);
  return (
    <div className="hero relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div className="dots pointer-events-none absolute inset-0 -z-10" />
      <div className="pointer-events-none absolute -top-24 -right-20 -z-10 size-96 animate-blob rounded-full bg-[#fbbf24]/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 -z-10 size-96 animate-blob rounded-full bg-[#c084fc]/30 blur-3xl [animation-delay:-7s]" />
      <div className="w-full max-w-[400px] animate-rise">
        <div className="mb-6 flex items-center gap-3 text-white"><Logo className="size-12" /><div><h1 className="text-3xl">Trade desk</h1><p className="text-sm text-white/70">Plan. Pre-clear. Hold. Repeat.</p></div></div>
        <form className="rounded-[28px] border border-line bg-panel p-6 shadow-2xl" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (String(f.get("user") || "").trim().toLowerCase().replace(/@.*/, "") === "demo") { location.assign("/demo"); return; }
          setBusy(true); setErr("");
          const { error } = await supabase().auth.signInWithPassword({ email: toEmail(String(f.get("user") || "")), password: String(f.get("pass") || "") });
          if (error) { setErr(error.message === "Invalid login credentials" ? "Wrong username or password." : error.message); setBusy(false); return; }
          try { localStorage.setItem("td-last-active", String(Date.now())); } catch {}
          location.replace("/mfa");
        }}>
          <h2 className="mb-4 text-2xl">Welcome back</h2>
          <label className="mb-3 block text-[13px] font-semibold text-mute">Username<input className="mt-1.5 font-normal" name="user" autoComplete="username" autoCapitalize="none" /></label>
          <label className="mb-3 block text-[13px] font-semibold text-mute">Password<input className="mt-1.5 font-normal" name="pass" type="password" autoComplete="current-password" autoFocus /></label>
          {err && <p className="mb-3 animate-pop rounded-xl bg-hotsoft px-3 py-2 text-sm font-semibold text-hot" role="alert">{err}</p>}
          <button className="btn btn-pri mt-1 w-full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in →"}</button>
        </form>
        <p className="mt-4 text-center text-sm text-white/80">New here? <Link className="font-semibold text-white underline" href="/demo">Try the demo →</Link></p>
      </div>
    </div>
  );
}
