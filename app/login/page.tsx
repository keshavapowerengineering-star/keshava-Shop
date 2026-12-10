import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { login } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };
type Props = { searchParams: Promise<{ next?: string; e?: string }> };

export default async function Login({ searchParams }: Props) {
  const { next = "/account", e } = await searchParams;
  // Already logged in (e.g. sent here from Add to Cart): go straight on. Only paths inside the shop.
  if (await getMe().catch(() => null)) redirect(/^\/(?![/\\])/.test(next) ? next : "/account");
  return (
    <main id="main" className="narrow">
      <section className="sec"><div className="sec-head"><span className="lab">Business account</span><h1>Log in</h1><p>See your company&#8217;s prices, order from the cart, and download GST invoices.</p></div>
        {e === "link" && <p className="notice err">That link has expired or was already used. Please log in, or ask for a new link.</p>}
        <ActionForm action={login} className="scope">
          <input type="hidden" name="next" value={next} />
          <div className="field"><label htmlFor="em">Email</label><input id="em" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label htmlFor="pw">Password</label><input id="pw" name="password" type="password" autoComplete="current-password" required /></div>
          <div className="hero-cta"><Submit>Log in <span className="ar">→</span></Submit><Link className="btn" href={`/signup?next=${encodeURIComponent(next)}`}>Open an account</Link></div>
          <p className="note"><Link href="/forgot">Forgot your password?</Link></p>
        </ActionForm></section>
    </main>
  );
}
