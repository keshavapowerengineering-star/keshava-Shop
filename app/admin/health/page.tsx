import { requireStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { cfConfigured, cfEnv } from "@/lib/cashfree";
import { siteEmail, siteUrl } from "@/lib/config";
import { turnstileOn } from "@/lib/guard";

export const dynamic = "force-dynamic";
type Check = { name: string; state: "ok" | "warn" | "bad"; text: string };
const when = (t?: string | null) => t ? new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "never";

/** Admin -> Health: is everything set up and working? */
export default async function Health() {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const db = adminClient();
  const head = { count: "exact" as const, head: true };
  const [size, prods, prices, mig3, mig4, errs, lastPay, pending] = await Promise.all([
    db.rpc("db_size_bytes"),
    db.from("products").select("id", head).eq("active", true),
    db.from("list_prices").select("id", head),
    db.from("products").select("option_info").limit(1),
    db.from("products").select("image_path").limit(1),
    db.from("error_log").select("at,path,kind,message,digest").order("at", { ascending: false }).limit(25),
    db.from("payments").select("status,env,updated_at").neq("status", "created").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("companies").select("id", head).eq("status", "pending"),
  ]);
  const { count: photos } = await db.from("products").select("id", head).neq("image_path", "");
  const mb = size.data ? Number(size.data) / 1048576 : null;
  const errors24 = (errs.data || []).filter((e) => Date.now() - new Date(e.at).getTime() < 86400000).length;
  const checks: Check[] = [
    { name: "Database", state: size.error ? "bad" : mb! > 400 ? "warn" : "ok", text: size.error ? `Not reachable or migration 0005 not run (${size.error.message})` : `${mb!.toFixed(1)} MB used of 500 MB on the free plan${mb! > 400 ? ": time for Supabase Pro" : ""}` },
    { name: "Database updates", state: mig3.error || mig4.error || errs.error ? "bad" : "ok", text: mig3.error ? "Run supabase/migrations/0003_catalogue_numbers.sql" : mig4.error ? "Run supabase/migrations/0004_product_images.sql" : errs.error ? "Run supabase/migrations/0005_rate_limits_and_errors.sql" : "Migrations 0001 to 0005 are in place" },
    { name: "Catalogue", state: (prods.count || 0) > 0 ? "ok" : "bad", text: `${prods.count ?? 0} products in the shop, ${prices.count ?? 0} list prices, ${photos ?? 0} with a photo` },
    { name: "Payments (Cashfree)", state: !cfConfigured() ? "warn" : "ok", text: !cfConfigured() ? "Not set up: buyers can pay by bank transfer or on credit only" : `${cfEnv() === "sandbox" ? "TEST mode (sandbox keys)" : "LIVE"} · last payment update: ${lastPay.data ? `${when(lastPay.data.updated_at)} (${lastPay.data.status}, ${lastPay.data.env})` : "none yet"}` },
    { name: "Email alerts to staff", state: process.env.RESEND_API_KEY && process.env.ALERT_EMAIL_TO ? "ok" : "warn", text: process.env.RESEND_API_KEY && process.env.ALERT_EMAIL_TO ? `On: new quote requests, orders and errors go to ${process.env.ALERT_EMAIL_TO}` : "Off: set RESEND_API_KEY and ALERT_EMAIL_TO to get emails for new requests, orders and errors" },
    { name: "Bot check on forms", state: turnstileOn() ? "ok" : "warn", text: turnstileOn() ? "Cloudflare Turnstile is on for sign-up, password reset and quote requests" : "Off: set NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY. Rate limits apply either way." },
    { name: "Shop address and contact", state: siteEmail() ? "ok" : "warn", text: `${siteUrl()} · contact email ${siteEmail() ? "set" : "not set (SITE_EMAIL)"}` },
    { name: "Errors", state: errors24 ? "warn" : "ok", text: errors24 ? `${errors24} in the last 24 hours: see below` : "None in the last 24 hours" },
    { name: "Companies waiting for approval", state: pending.count ? "warn" : "ok", text: `${pending.count ?? 0}` },
  ];
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Admin</span><h1>Health</h1><p>Is the shop set up and working? Green is fine, amber needs a look, red needs fixing.</p></div>
      <table className="tbl health"><tbody>{checks.map((c) => <tr key={c.name}><th scope="row">{c.name}</th><td><span className={`pill ${c.state === "ok" ? "s-paid" : c.state === "warn" ? "s-pending" : "s-failed"}`}>{c.state === "ok" ? "OK" : c.state === "warn" ? "Check" : "Fix"}</span></td><td>{c.text}</td></tr>)}</tbody></table>
      <h2>Recent server errors</h2>
      {errs.data?.length ? <table className="tbl"><thead><tr><th>When</th><th>Where</th><th>Error</th></tr></thead><tbody>
        {errs.data.map((e, i) => <tr key={i}><td>{when(e.at)}</td><td><code>{e.path}</code><br /><small className="dim">{e.kind}</small></td><td><pre className="errmsg">{e.message}</pre></td></tr>)}</tbody></table>
        : <p className="dim">No errors recorded.</p>}
      <p className="note">Errors are kept 60 days. Staff get an email for the first error in any 30 minutes when email alerts are on.</p>
    </section>
  );
}
