import type { NextConfig } from "next";

// Content Security Policy: what a page may load. Payments: Cashfree's SDK and checkout; bot check: Cloudflare
// Turnstile; photos and BOQ uploads: Supabase. 'unsafe-inline' scripts are needed by Next.js on cached pages.
const supabase = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const dev = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://sdk.cashfree.com https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} https://*.cashfree.com https://challenges.cloudflare.com`.replace(/\s+/g, " "),
  "frame-src https://*.cashfree.com https://challenges.cloudflare.com",
  "form-action 'self' https://*.cashfree.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/(account|admin|cart|checkout|pay)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  async redirects() {
    // Old static-shop file names, in case anyone bookmarked them
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/p-:pid.html", destination: "/p/:pid", permanent: true },
    ];
  },
};
export default config;
