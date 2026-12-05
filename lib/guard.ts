import "server-only";
import { headers } from "next/headers";
import { adminClient } from "./supabase/server";

/** The visitor's IP address as Netlify (or a proxy in front of the shop) reports it. */
export async function clientIp(h?: Headers): Promise<string> {
  const hh = h || await headers();
  return (hh.get("x-nf-client-connection-ip") || hh.get("x-real-ip") || hh.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 64);
}

/** Per-IP limits for public forms: at most `max` requests per `seconds`. If the database cannot be asked
 *  (for example migration 0005 not run yet), the request is let through and the problem is logged. */
export const LIMITS = {
  rfq: [10, 3600], upload: [20, 3600], signup: [5, 3600], forgot: [5, 3600], login: [20, 900],
} as const satisfies Record<string, readonly [number, number]>;

export async function allowed(kind: keyof typeof LIMITS, ip: string): Promise<boolean> {
  const [max, seconds] = LIMITS[kind];
  try {
    const { data, error } = await adminClient().rpc("take_rate", { p_key: `${kind}:${ip}`, p_max: max, p_seconds: seconds });
    if (error) throw new Error(error.message);
    return data !== false;
  } catch (e) {
    console.error("rate limit check failed:", (e as Error).message);
    return true;
  }
}
export const TOO_MANY = "Too many requests from your connection. Please wait a while, or call or WhatsApp us.";

/** Cloudflare Turnstile bot check. Off (always passes) until TURNSTILE_SECRET_KEY and
 *  NEXT_PUBLIC_TURNSTILE_SITE_KEY are set. */
export const turnstileOn = () => !!(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
export async function humanCheck(token: string | null | undefined, ip: string): Promise<boolean> {
  if (!turnstileOn()) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token, ...(ip !== "unknown" ? { remoteip: ip } : {}) });
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(8000) });
    const j = await r.json() as { success?: boolean };
    return j.success === true;
  } catch (e) {
    console.error("Turnstile check failed:", (e as Error).message);
    return false;
  }
}
export const NOT_HUMAN = "Please complete the “I am human” check and try again.";
