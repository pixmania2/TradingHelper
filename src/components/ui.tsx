import type { ReactNode } from "react";
import { safeUrl } from "@/lib/format";
import type { Source } from "@/lib/types";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const TONE: Record<string, string> = { ok: "tag-ok", hot: "tag-hot", warn: "tag-warn", brand: "tag-brand" };
export function Tag({ tone, children, dot }: { tone?: string; children: ReactNode; dot?: boolean }) {
  return <span className={cx("tag", tone && TONE[tone])}>{dot && <i className="size-1.5 rounded-full bg-current" />}{children}</span>;
}

export function Section({ title, eyebrow, action, children, className }: { title: ReactNode; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("mb-7 md:mb-10", className)}>
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div>{eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}<h2 className="text-[22px] md:text-[26px]">{title}</h2></div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Sources({ list, max = 6 }: { list?: Source[]; max?: number }) {
  const ok = (list || []).slice(0, max).filter((x) => safeUrl(x.url));
  if (!ok.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px] text-mute">
      <span>Sources</span>
      {ok.map((x, i) => (
        <a key={i} className="rounded-full border border-line px-2.5 py-0.5 transition-colors hover:border-brand hover:text-brand" href={safeUrl(x.url)!} target="_blank" rel="noopener noreferrer">{x.title || "link"} ↗</a>
      ))}
    </div>
  );
}

export const CALL_TONE: Record<string, string> = { Add: "ok", Buy: "ok", Apply: "ok", Hold: "brand", Wait: "warn", Watch: "warn", Trim: "hot", Sell: "hot", Exit: "hot", Avoid: "hot" };

export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">{children}</div>;
}

export function Cards({ children, min = 290 }: { children: ReactNode; min?: number }) {
  return <div className="stagger grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill,minmax(min(${min}px,100%),1fr))` }}>{children}</div>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("flex flex-col gap-2.5 rounded-3xl border border-line bg-panel p-4 shadow-card transition-[transform,box-shadow,border-color] duration-200 md:hover:-translate-y-0.5 md:hover:border-brand/40 md:p-5", className)}>{children}</div>;
}

export function Empty({ icon = "✦", children }: { icon?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-5 text-sm text-mute">
      <span className="grid size-9 flex-none place-items-center rounded-full bg-brandsoft text-brand">{icon}</span><div>{children}</div>
    </div>
  );
}

/** Coloured round badge with a symbol's first letters. */
const HUES = ["#6366f1", "#f59e0b", "#10b981", "#ec4899", "#0ea5e9", "#8b5cf6", "#ef4444", "#14b8a6"];
export function SymBadge({ sym, size = "size-10" }: { sym: string; size?: string }) {
  const h = HUES[[...sym].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return <span className={cx("grid flex-none place-items-center rounded-2xl font-display text-[13px] font-bold text-white", size)} style={{ background: `linear-gradient(135deg, ${h}, color-mix(in oklab, ${h} 60%, black))` }} aria-hidden>{sym.slice(0, 2)}</span>;
}
export const symHue = (sym: string) => HUES[[...sym].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
