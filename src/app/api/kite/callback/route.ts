import { NextResponse, type NextRequest } from "next/server";
import { STATE_COOKIE, cookieFor, exchangeToken, signedIn, tokenExpiry } from "@/lib/kite/server";

export async function GET(req: NextRequest) {
  const u = await signedIn();
  if (!u) return NextResponse.redirect(new URL("/login", req.url));
  const p = req.nextUrl.searchParams, rt = p.get("request_token");
  const state = req.cookies.get(STATE_COOKIE)?.value;
  if (!state || p.get("state") !== state) return NextResponse.redirect(new URL("/holdings?kite=error&msg=" + encodeURIComponent("Kite login expired or didn't start here. Try again."), req.url));
  if (p.get("status") !== "success" || !rt) return NextResponse.redirect(new URL("/holdings?kite=cancelled", req.url));
  try {
    const token = await exchangeToken(u, rt);
    const res = NextResponse.redirect(new URL("/holdings?kite=connected", req.url));
    // The token lives only in this browser's cookie, never in the database.
    res.cookies.set(cookieFor(u), token, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/kite", expires: tokenExpiry() });
    res.cookies.set(STATE_COOKIE, "", { path: "/api/kite", maxAge: 0 });
    return res;
  } catch (e) {
    const u = new URL("/holdings", req.url); u.searchParams.set("kite", "error"); u.searchParams.set("msg", (e as Error).message.slice(0, 200));
    return NextResponse.redirect(u);
  }
}
