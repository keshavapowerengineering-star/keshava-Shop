import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/form";
import { Turnstile } from "@/components/turnstile";
import { forgot } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function Forgot() {
  return (
    <main id="main" className="narrow">
      <section className="sec"><div className="sec-head"><span className="lab">Account</span><h1>Reset your password</h1><p>We will email you a link to set a new one.</p></div>
        <ActionForm action={forgot} className="scope">
          <div className="field"><label htmlFor="em">Email</label><input id="em" name="email" type="email" autoComplete="email" required /></div>
          <Turnstile />
          <Submit>Send link</Submit>
        </ActionForm></section>
    </main>
  );
}
