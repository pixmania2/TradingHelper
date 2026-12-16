import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { KITE_LOGIN, STATE_COOKIE, kiteKeys, signedIn } from "@/lib/kite/server";

export async function GET(req: NextRequest) {
  const u = await signedIn();
  if (!u) return NextResponse.redirect(new URL("/login", req.url));
  const k = kiteKeys(u);
  if (!k) return NextResponse.redirect(new URL("/holdings?kite=nokeys", req.url));
  // A one-time state value ties Kite's callback to this browser's own login click.
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(`${KITE_LOGIN}?v=3&api_key=${encodeURIComponent(k.key)}&redirect_params=${encodeURIComponent(`state=${state}`)}`);
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/kite", maxAge: 600 });
  return res;
}
