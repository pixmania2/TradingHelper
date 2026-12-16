"use client";
import { useEffect, useRef, useState } from "react";

/** Counts up to the number inside a label like "12", "+3.4%" or "60d". */
export function CountUp({ value }: { value: string }) {
  const m = value.match(/^([^\d-]*)(-?\d+(?:\.\d+)?)(.*)$/);
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (!m || matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const target = parseFloat(m[2]), dp = (m[2].split(".")[1] || "").length, start = from.current, t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3), v = start + (target - start) * e;
      setShown(m[1] + v.toFixed(dp) + m[3]);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <>{shown}</>;
}
