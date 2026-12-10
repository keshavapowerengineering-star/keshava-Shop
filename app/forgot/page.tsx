import Link from "next/link";
import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Turnstile } from "@/components/turnstile";
import { AuthShell } from "@/components/auth-shell";
import { forgot } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function Forgot() {
  return (
    <AuthShell title="Reset your password" intro="Enter the email you log in with. We’ll send you a link to set a new password.">
      <ActionForm action={forgot} className="auth-form">
        <div className="field"><label htmlFor="em">Work email</label><input id="em" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@company.com" required autoFocus /></div>
        <Turnstile />
        <Submit className="btn solid big auth-submit">Send the link</Submit>
      </ActionForm>
      <p className="auth-switch"><Link href="/login">← Back to log in</Link></p>
    </AuthShell>
  );
}
