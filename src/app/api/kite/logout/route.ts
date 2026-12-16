import { NextResponse } from "next/server";
import { cookieFor, signedIn } from "@/lib/kite/server";

export async function POST() {
  const u = await signedIn();
  const res = NextResponse.json({ ok: true });
  if (u) res.cookies.set(cookieFor(u), "", { path: "/api/kite", maxAge: 0 });
  res.cookies.set("kite_token", "", { path: "/api/kite", maxAge: 0 });
  return res;
}
