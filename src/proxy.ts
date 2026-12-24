import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

// Refreshes the Supabase session cookie on each page request and sends
// signed-out visitors to /login. Data access itself is guarded by RLS.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getClaims();
  const signedIn = !!data?.claims?.sub;
  // Password alone is not enough: every session must also pass the authenticator code (aal2).
  const twoStep = data?.claims?.aal === "aal2";
  const path = request.nextUrl.pathname;
  const go = (to: string) => { const url = request.nextUrl.clone(); url.pathname = to; url.search = ""; return NextResponse.redirect(url); };
  // /demo is public. With its cookie (and no real session) the desk pages run on sample data held in the
  // browser; the demo never reaches the database or Kite.
  if (path === "/demo") return signedIn && twoStep ? go("/") : response;
  const demo = !signedIn && /(?:^|;\s*)td-demo=(new|pro|csv)/.test(request.headers.get("cookie") || "");
  if (demo && path.startsWith("/api/")) return NextResponse.json({ error: "Not available in the demo." }, { status: 401 });
  if (demo && path !== "/mfa") return response;
  if (signedIn && !twoStep && path !== "/mfa") return path.startsWith("/api/") ? NextResponse.json({ error: "Finish two-step sign-in first." }, { status: 401 }) : go("/mfa");
  if (signedIn && twoStep && path === "/mfa") return go("/");
  if (!signedIn && path === "/mfa") return go("/login");
  if (!signedIn && path !== "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (signedIn && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|manifest.webmanifest).*)"],
};
