import Link from "next/link";
import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Turnstile } from "@/components/turnstile";
import { signup } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Open a business account", robots: { index: false } };
type Props = { searchParams: Promise<{ next?: string; email?: string }> };

export default async function Signup({ searchParams }: Props) {
  const { next = "", email = "" } = await searchParams;
  return (
    <main id="main" className="narrow">
      <section className="sec"><div className="sec-head"><span className="lab">Business account</span><h1>Open an account</h1>
        <p>Step 1: create your login. Step 2: add your company and GSTIN. Once we approve the company, you see your prices and can order online. Colleagues can join the same company account.</p></div>
        <ActionForm action={signup} className="scope">
          <input type="hidden" name="next" value={next} />
          <div className="row2"><div className="field"><label htmlFor="fn">Your name</label><input id="fn" name="full_name" autoComplete="name" required /></div>
            <div className="field"><label htmlFor="ph">Mobile</label><input id="ph" name="phone" type="tel" autoComplete="tel" required placeholder="10-digit mobile" /></div></div>
          <div className="field"><label htmlFor="em">Work email</label><input id="em" name="email" type="email" autoComplete="email" required defaultValue={email} /></div>
          <div className="field"><label htmlFor="pw">Password (at least 8 characters)</label><input id="pw" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
          <Turnstile />
          <div className="hero-cta"><Submit>Create account <span className="ar">→</span></Submit><Link className="btn" href="/login">I have an account</Link></div>
          <p className="note">By opening an account you agree to our <Link href="/terms">terms of sale</Link>.</p>
        </ActionForm></section>
    </main>
  );
}
