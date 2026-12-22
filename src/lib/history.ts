"use client";
import { useEffect, useState } from "react";
import { demoHistory } from "./demo";
import { today } from "./format";
import type { Series } from "./returns";
import { useDesk } from "./store";

/** Daily closes for these symbols plus the Nifty 50, kept for the day in this tab. */
export function useHistory(syms: string[], from: string | null) {
  const { demo, items } = useDesk();
  const [state, setState] = useState<{ series: Series | null; missing: string[]; err: string; loading: boolean }>({ series: null, missing: [], err: "", loading: true });
  const key = `${syms.join(",")}|${from}|${today()}`;
  useEffect(() => {
    if (!from) { setState({ series: null, missing: [], err: "", loading: false }); return; }
    if (demo) { setState({ series: demoHistory([...items.values()], from), missing: [], err: "", loading: false }); return; }
    const cacheKey = "td-hist:" + key;
    try { const c = sessionStorage.getItem(cacheKey); if (c) { const j = JSON.parse(c); setState({ series: j.series, missing: j.missing, err: "", loading: false }); return; } } catch {}
    let live = true;
    setState((s) => ({ ...s, loading: true, err: "" }));
    fetch(`/api/market/history?syms=${encodeURIComponent(syms.join(","))}&from=${from}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || "Could not load prices."); return j; })
      .then((j) => { if (!live) return; try { sessionStorage.setItem(cacheKey, JSON.stringify(j)); } catch {} setState({ series: j.series, missing: j.missing || [], err: "", loading: false }); })
      .catch((e) => live && setState({ series: null, missing: [], err: String(e.message || e), loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, demo]);
  return state;
}
