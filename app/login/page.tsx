import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/form";
import { AuthShell, PasswordField } from "@/components/auth-shell";
import { login } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };
type Props = { searchParams: Promise<{ next?: string; e?: string }> };

export default async function Login({ searchParams }: Props) {
  const { next = "/account", e } = await searchParams;
  // Already logged in (e.g. sent here from Add to Cart): go straight on. Only paths inside the shop.
  if (await getMe().catch(() => null)) redirect(/^\/(?![/\\])/.test(next) ? next : "/account");
  const why = next.startsWith("/cart") || next.startsWith("/p/") ? "Log in to order and pay online." : next.startsWith("/account/orders") ? "Log in to track your orders." : null;
  return (
    <AuthShell tab="login" title="Welcome back" intro={why || "Log in to see your company’s prices, order from the cart and download GST invoices."}>
      {e === "link" && <p className="notice err">That link has expired or was already used. Please log in, or ask for a new link.</p>}
      <ActionForm action={login} className="auth-form">
        <input type="hidden" name="next" value={next} />
        <div className="field"><label htmlFor="em">Work email</label><input id="em" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" required autoFocus /></div>
        <PasswordField id="pw" label="Password" autoComplete="current-password" aside={<Link href="/forgot" className="auth-forgot">Forgot password?</Link>} />
        <Submit className="btn solid big auth-submit">Log in <span className="ar">→</span></Submit>
      </ActionForm>
      <p className="auth-switch">New to Keshava? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Open a business account</Link>. It takes a minute.</p>
    </AuthShell>
  );
}
