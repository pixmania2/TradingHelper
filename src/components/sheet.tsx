"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

interface SheetApi { open: (title: string, body: ReactNode) => void; close: () => void }
const Ctx = createContext<SheetApi | null>(null);
export const useSheet = () => { const s = useContext(Ctx); if (!s) throw new Error("useSheet outside SheetProvider"); return s; };

/** Bottom sheet on phones, centred dialog on wider screens. */
export function SheetProvider({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<{ title: string; body: ReactNode } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setSheet(null), []);
  const open = useCallback((title: string, body: ReactNode) => setSheet({ title, body }), []);
  useEffect(() => {
    if (!sheet) return;
    const prev = document.activeElement as HTMLElement | null;
    const first = box.current?.querySelector<HTMLElement>("input,select,textarea,button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; prev?.focus?.(); };
  }, [sheet, close]);
  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      {sheet && (
        <div className="fixed inset-0 z-50 flex animate-fade items-end justify-center overflow-y-auto bg-[rgb(10_12_24/.55)] backdrop-blur-sm md:items-start md:px-3 md:py-[6vh]"
          onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div ref={box} role="dialog" aria-modal="true" aria-label={sheet.title}
            className="max-h-[92vh] w-full animate-sheet overflow-y-auto rounded-t-[28px] border-t border-line bg-panel px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))] text-ink shadow-2xl md:max-h-none md:w-[min(580px,100%)] md:animate-pop md:rounded-[28px] md:border md:p-7">
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line md:hidden" aria-hidden />
            <div className="mb-4 flex items-start justify-between gap-3"><h2 className="text-[22px] md:text-[26px]">{sheet.title}</h2><button className="btn btn-sm size-9 min-h-9 flex-none p-0" aria-label="Close" onClick={close}>✕</button></div>
            {sheet.body}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
