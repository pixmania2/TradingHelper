"use client";
import { useState, type ReactNode } from "react";
import { num } from "@/lib/format";
import { useSheet } from "./sheet";

export type Field =
  | { k: string; label: string; type?: "text" | "date"; value?: string | null; ph?: string; wide?: boolean }
  | { k: string; label: string; type: "number"; value?: number | null; ph?: string; wide?: boolean }
  | { k: string; label: string; type: "area"; value?: string | null; ph?: string; wide?: boolean }
  | { k: string; label: string; type: "select"; options: readonly string[]; value?: string | null; wide?: boolean }
  | { k: string; label: string; type: "check"; value?: boolean | null };

export type Values = Record<string, string | number | boolean | null>;

/** A sheet form. onSave returns an error message to keep it open. */
export function FormSheet({ fields, onSave, intro }: { fields: Field[]; onSave: (v: Values) => string | void | Promise<string | void>; intro?: ReactNode }) {
  const { close } = useSheet();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget), v: Values = {};
      for (const f of fields) {
        const raw = fd.get(f.k);
        v[f.k] = f.type === "check" ? raw === "on" : f.type === "number" ? num(raw) : String(raw ?? "").trim();
      }
      setBusy(true);
      const r = await onSave(v);
      setBusy(false);
      if (typeof r === "string") { setErr(r); return; }
      close();
    }}>
      {intro}
      <div className="grid grid-cols-1 gap-x-3 md:grid-cols-2">
        {fields.map((f) => <FieldView key={f.k} f={f} />)}
      </div>
      {err && <p className="mb-2 text-sm font-semibold text-hot" role="alert">{err}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="btn btn-pri min-w-28" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        <button className="btn" type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}

function FieldView({ f }: { f: Field }) {
  if (f.type === "check")
    return <label className="col-span-full mb-2 flex items-start gap-3 rounded-2xl border border-line bg-panel2 px-3 py-2.5 text-sm font-medium">
      <input type="checkbox" name={f.k} defaultChecked={!!f.value} /> {f.label}</label>;
  const wide = "wide" in f && f.wide ? "col-span-full" : "";
  let input: ReactNode;
  if (f.type === "select") input = <select name={f.k} defaultValue={f.value ?? f.options[0]}>{f.options.map((o) => <option key={o}>{o}</option>)}</select>;
  else if (f.type === "area") input = <textarea name={f.k} defaultValue={f.value ?? ""} placeholder={f.ph} />;
  else if (f.type === "number") input = <input name={f.k} type="number" step="any" inputMode="decimal" defaultValue={f.value ?? ""} placeholder={f.ph} />;
  else input = <input name={f.k} type={f.type || "text"} defaultValue={f.value ?? ""} placeholder={f.ph}
    autoCapitalize={f.k === "sym" ? "characters" : undefined} />;
  return <label className={`mb-3 block text-[13px] font-semibold text-mute ${wide}`}>{f.label}<div className="mt-1.5 font-normal text-ink">{input}</div></label>;
}

export function InfoActions({ children }: { children?: ReactNode }) {
  const { close } = useSheet();
  return <div className="mt-3.5 flex flex-wrap gap-2">{children}<button className="btn" onClick={close}>Close</button></div>;
}
