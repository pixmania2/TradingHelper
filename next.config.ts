import type { NextConfig } from "next";
import { SUPABASE_URL } from "./src/lib/supabase/config";

const sb = new URL(SUPABASE_URL);
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${sb.origin} ${sb.protocol === "https:" ? "wss" : "ws"}://${sb.host}`,
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");
const security = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: security },
      // Nothing personal may sit in a shared or browser cache.
      { source: "/((?!_next/static|icon.svg).*)", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
  async redirects() {
    // Old single-page app lived at /app/index.html with #hash tabs.
    return [{ source: "/app/index.html", destination: "/", permanent: false }, { source: "/setup", destination: "/profile", permanent: false }, { source: "/ideas", destination: "/", permanent: false }];
  },
};

export default nextConfig;
