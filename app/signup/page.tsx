import Link from "next/link";
import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Turnstile } from "@/components/turnstile";
import { AuthShell, PasswordField } from "@/components/auth-shell";
import { signup } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Open a business account", robots: { index: false } };
type Props = { searchParams: Promise<{ next?: string; email?: string }> };

export default async function Signup({ searchParams }: Props) {
  const { next = "", email = "" } = await searchParams;
  return (
    <AuthShell tab="signup" title="Open a business account" intro={<>Two short steps: <b>1.</b> create your login, <b>2.</b> add your company and GSTIN. You can buy at list prices straight away; your account prices follow once we approve the company.</>}>
      <ActionForm action={signup} className="auth-form">
        <input type="hidden" name="next" value={next} />
        <div className="row2">
          <div className="field"><label htmlFor="fn">Your name</label><input id="fn" name="full_name" autoComplete="name" required /></div>
          <div className="field"><label htmlFor="ph">Mobile</label><input id="ph" name="phone" type="tel" inputMode="numeric" autoComplete="tel" maxLength={13} required placeholder="10-digit mobile" /></div>
        </div>
        <div className="field"><label htmlFor="em">Work email</label><input id="em" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" required defaultValue={email} /></div>
        <PasswordField id="pw" label="Password (at least 8 characters)" autoComplete="new-password" minLength={8} />
        <Turnstile />
        <Submit className="btn solid big auth-submit">Create account <span className="ar">→</span></Submit>
        <p className="auth-fine">By opening an account you agree to our <Link href="/terms">terms of sale</Link>.</p>
      </ActionForm>
      <p className="auth-switch">Already have an account? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Log in</Link></p>
    </AuthShell>
  );
}
