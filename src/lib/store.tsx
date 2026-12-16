"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase/client";
import { uid } from "./format";
import type { Items } from "./domain";
import type { Item } from "./types";
import { demoName, demoPersona, endDemo, loadDemo, saveDemo, type Persona } from "./demo";

type Mode = "loading" | "ready" | "error";
interface Desk {
  mode: Mode; err?: string; items: Items; userId: string | null; name: string;
  put: (...list: Item[]) => Promise<void>;
  del: (id: string) => Promise<void>;
  flash: (msg: string) => void; message: string | null;
  signOut: () => Promise<void>;
  /** Set when this tab runs the sample demo desk instead of a real login. */
  demo: Persona | null;
}
const Ctx = createContext<Desk | null>(null);
export const useDesk = () => { const d = useContext(Ctx); if (!d) throw new Error("useDesk outside DeskProvider"); return d; };

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export function DeskProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Items>(new Map());
  const [mode, setMode] = useState<Mode>("loading");
  const [err, setErr] = useState<string>();
  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [demo, setDemo] = useState<Persona | null>(null);
  const demoRef = useRef<Persona | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flash = useCallback((m: string) => {
    setMessage(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMessage(null), 6000);
  }, []);

  useEffect(() => {
    const p = demoPersona();
    if (p) {
      demoRef.current = p; setDemo(p); setUserId("demo"); setName(demoName(p));
      setItems(new Map(loadDemo(p).map((x) => [x.id, x])));
      setMode("ready");
      return;
    }
    const sb = supabase();
    let ch: RealtimeChannel | null = null, gone = false;
    (async () => {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) { location.replace("/login"); return; }
      const id = session.user.id; setUserId(id);
      const local = (session.user.email || "").split("@")[0];
      setName(local ? local[0].toUpperCase() + local.slice(1) : "");
      const rows: { id: string; data: Item }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from("items").select("id,data").range(from, from + 999);
        if (error) { setErr(error.message); setMode("error"); return; }
        rows.push(...data); if (data.length < 1000) break;
      }
      if (gone) return;
      setItems(new Map(rows.map((r) => [r.id, { ...r.data, id: r.id } as Item])));
      setMode("ready");
      ch = sb.channel("items-" + id).on("postgres_changes",
        { event: "*", schema: "public", table: "items", filter: "user_id=eq." + id },
        (p) => {
          if (p.eventType === "DELETE") {
            const oid = (p.old as { id?: string })?.id;
            if (oid) setItems((m) => { if (!m.has(oid)) return m; const n = new Map(m); n.delete(oid); return n; });
            return;
          }
          const r = p.new as { id?: string; data?: Item };
          if (!r?.id) return;
          const v = { ...r.data, id: r.id } as Item;
          setItems((m) => { const cur = m.get(r.id!); if (cur?.upd && v.upd && cur.upd > v.upd) return m; const n = new Map(m); n.set(r.id!, v); return n; });
        }).subscribe();
    })();
    return () => { gone = true; if (ch) sb.removeChannel(ch); };
  }, []);

  const put = useCallback(async (...list: Item[]) => {
    const now = Date.now();
    const rows = list.map((o) => ({ ...clone(o), id: o.id || uid(), upd: now }) as Item);
    setItems((m) => { const n = new Map(m); rows.forEach((r) => n.set(r.id, r)); return n; });
    if (demoRef.current) return;
    const { error } = await supabase().from("items").upsert(
      rows.map((r) => ({ id: r.id, type: r.type, data: r, updated_at: new Date(now).toISOString() })),
      { onConflict: "user_id,id" });
    if (error) flash("Could not save: " + error.message);
  }, [flash]);

  const del = useCallback(async (id: string) => {
    setItems((m) => { const n = new Map(m); n.delete(id); return n; });
    if (demoRef.current) return;
    const { error } = await supabase().from("items").delete().eq("id", id);
    if (error) flash("Could not delete: " + error.message);
  }, [flash]);

  const signOut = useCallback(async () => {
    if (demoRef.current) { endDemo(); location.replace("/demo"); return; }
    await supabase().auth.signOut(); location.replace("/login");
  }, []);

  // Demo changes last for this tab only.
  useEffect(() => { if (demo && mode === "ready") saveDemo(demo, [...items.values()]); }, [demo, mode, items]);

  // Sign out after 30 minutes without a tap or key press, also if the phone slept with the app open.
  useEffect(() => {
    const IDLE = 30 * 60e3, KEY = "td-last-active";
    const touch = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch {} };
    const check = () => {
      const last = Number(localStorage.getItem(KEY) || Date.now());
      if (Date.now() - last > IDLE) void signOut();
    };
    check(); touch();
    let t = 0;
    const onAct = () => { if (Date.now() - t > 15e3) { t = Date.now(); touch(); } };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, onAct, { passive: true }));
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVis);
    const iv = window.setInterval(check, 60e3);
    return () => { evs.forEach((e) => window.removeEventListener(e, onAct)); document.removeEventListener("visibilitychange", onVis); clearInterval(iv); };
  }, [signOut]);

  const value = useMemo(() => ({ mode, err, items, userId, name, put, del, flash, message, signOut, demo }),
    [mode, err, items, userId, name, put, del, flash, message, signOut, demo]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
