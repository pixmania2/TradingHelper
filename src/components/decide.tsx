"use client";
import { useDesk } from "@/lib/store";
import { needsPreclear } from "@/lib/domain";
import { fd, today } from "@/lib/format";
import type { Decision } from "@/lib/types";
import { useSheet } from "./sheet";
import { FormSheet } from "./form";
import { Tag } from "./ui";

/** One fixed id per recommendation, so a later run can find the answer. */
export const decisionId = (src: Decision["src"], sym: string, call: string, recDate: string) =>
  `dec_${src}_${sym}_${call}_${recDate}`.replace(/[^A-Za-z0-9_-]/g, "-");

const REASONS = ["Price moved out of the range", "Pre-clearance denied", "Not enough cash", "I don't agree with the thesis", "Too risky for me",
  "I prefer a different stock", "Not now: timing", "Already own enough of it", "Other"];

/** Accept or reject one of Claude's recommendations. A rejection asks why. */
export function Decide({ src, sym, call, recDate }: { src: Decision["src"]; sym: string; call: string; recDate: string }) {
  const { items, put, del } = useDesk();
  const { open } = useSheet();
  const id = decisionId(src, sym, call, recDate);
  const d = items.get(id) as Decision | undefined;
  const base = { id, type: "decision" as const, src, sym, call, recDate, date: today() };

  if (d) {
    const ok = d.status === "accepted";
    return <div className="mt-2 grid gap-1.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <Tag dot tone={ok ? "ok" : "hot"}>{ok ? "You accepted" : "You rejected"}</Tag>
        {!d.seen && <button className="btn btn-sm" onClick={() => del(id)}>Undo</button>}
      </div>
      {!ok && d.reason && <p>Why: {d.reason}{d.detail ? `. ${d.detail}` : ""}</p>}
      <p className="text-xs text-mute">{fd(d.date)}{d.seen ? ` · Claude took it into account ${fd(d.seen)}` : " · Claude reads it on the next run"}</p>
      {d.reply && <p className="rounded-xl bg-panel2 px-2.5 py-1.5"><b>Claude:</b> {d.reply}</p>}
    </div>;
  }

  const reject = () => open(`Reject ${call} ${sym}`, <FormSheet
    intro={<p className="mb-4 text-sm text-mute">Your reason tells Claude what to change. It won&apos;t repeat this call, and the next run looks for a better fit.</p>}
    fields={[
      { k: "reason", label: "Main reason", type: "select", options: needsPreclear(items) ? REASONS : REASONS.filter((r) => r !== "Pre-clearance denied"), wide: true },
      { k: "detail", label: "Anything else Claude should know (needed for Other)", type: "area", wide: true, ph: "e.g. I'd rather add to banks than buy a new sector" },
    ]}
    onSave={(v) => {
      const reason = String(v.reason || ""), detail = String(v.detail || "").trim();
      if (reason === "Other" && !detail) return "Tell Claude the reason.";
      put({ ...base, status: "rejected", reason, detail: detail || undefined });
    }} />);

  return <div className="mt-2 flex flex-wrap gap-2">
    <button className="btn btn-sm" onClick={() => put({ ...base, status: "accepted" })}>✓ Accept</button>
    <button className="btn btn-sm" onClick={reject}>✕ Reject</button>
  </div>;
}
