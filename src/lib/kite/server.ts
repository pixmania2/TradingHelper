import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

// Read-only Kite Connect helpers. The app never places, changes or cancels orders.
export const KITE_ROOT = process.env.KITE_API_ROOT || "https://api.kite.trade";
export const KITE_LOGIN = process.env.KITE_LOGIN_URL || "https://kite.zerodha.com/connect/login";
export const STATE_COOKIE = "kite_state";

export interface KiteUser { id: string; name: string }

/** Each user's Kite token gets its own cookie, so two people on one phone never share a session. */
export const cookieFor = (u: KiteUser) => `kite_token_${u.name.toLowerCase()}`;

/**
 * Keys per user: KITE_API_KEY_<USERNAME> / KITE_API_SECRET_<USERNAME> (e.g. KITE_API_KEY_RAVI),
 * falling back to the shared KITE_API_KEY / KITE_API_SECRET.
 */
export const kiteKeys = (u: KiteUser) => {
  const own = process.env[`KITE_API_KEY_${u.name}`], ownSecret = process.env[`KITE_API_SECRET_${u.name}`];
  if (own && ownSecret) return { key: own, secret: ownSecret };
  const key = process.env.KITE_API_KEY, secret = process.env.KITE_API_SECRET;
  return key && secret ? { key, secret } : null;
};

/** The signed-in desk user (username = part of the email before @), or null. */
export async function signedIn(): Promise<KiteUser | null> {
  const jar = await cookies();
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, { cookies: { getAll: () => jar.getAll(), setAll() {} } });
  const { data } = await sb.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub || c.aal !== "aal2") return null;
  const name = String(c.email || "").split("@")[0].toUpperCase().replace(/[^A-Z0-9]/g, "_") || "USER";
  return { id: c.sub, name };
}

export async function exchangeToken(u: KiteUser, requestToken: string) {
  const k = kiteKeys(u); if (!k) throw new Error("Kite keys are not set on the server.");
  const checksum = createHash("sha256").update(k.key + requestToken + k.secret).digest("hex");
  const r = await fetch(`${KITE_ROOT}/session/token`, {
    method: "POST", headers: { "X-Kite-Version": "3", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ api_key: k.key, request_token: requestToken, checksum }), cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.data?.access_token) throw new Error(j?.message || `Kite login failed (${r.status})`);
  return j.data.access_token as string;
}

export async function kiteGet<T>(u: KiteUser, path: string, token: string): Promise<T> {
  const k = kiteKeys(u)!;
  const r = await fetch(`${KITE_ROOT}${path}`, { headers: { "X-Kite-Version": "3", Authorization: `token ${k.key}:${token}` }, cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (r.status === 403 || j?.error_type === "TokenException") throw Object.assign(new Error("Kite session expired. Log in again."), { expired: true });
  if (!r.ok) throw new Error(j?.message || `Kite request failed (${r.status})`);
  return j.data as T;
}

/** Kite tokens die around 6 AM IST the next day. */
export function tokenExpiry() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  const next = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + (ist.getUTCHours() >= 6 ? 1 : 0), 6) - 5.5 * 3600e3;
  return new Date(next);
}
