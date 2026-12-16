const pad = (n: number | string) => String(n).padStart(2, "0");
export const ds = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const pd = (s: string) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
export const today = () => ds(new Date());
export const addD = (s: string, n: number) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
export const addY = (s: string, n: number) => { const d = pd(s); d.setFullYear(d.getFullYear() + n); return ds(d); };
export const diff = (a: string, b: string) => Math.round((pd(b).getTime() - pd(a).getTime()) / 864e5);
export const fd = (s?: string | null) => s ? pd(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" }) : "";
export const fds = (s?: string | null) => s ? pd(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
export const inr = (v: number | null | undefined, dp = 0) =>
  v != null && isFinite(v) ? "₹" + Number(v).toLocaleString("en-IN", { maximumFractionDigits: dp, minimumFractionDigits: dp }) : "–";
export const pct = (v: number | null | undefined) => v != null && isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(1) + "%" : "–";
export const num = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/[₹,\s]/g, "")); return isFinite(n) ? n : null; };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const SYM = (s?: string | null) => String(s || "").trim().toUpperCase().replace(/\s+/g, "");
export const safeUrl = (u?: string) => (u && /^https:\/\//.test(u) ? u : null);
export { pad };
