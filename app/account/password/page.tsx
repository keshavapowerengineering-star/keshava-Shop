import { requireMe } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/form";
import { setPassword } from "@/app/actions/auth";
import { AccountNav } from "@/components/account-nav";

export default async function PasswordPage() {
  const me = await requireMe("/account/password");
  return (
    <main id="main">
      <AccountNav me={me} cur="/account/password" />
      <section className="sec narrow-inner"><div className="sec-head"><span className="lab">Account</span><h1>Set a new password</h1></div>
        <ActionForm action={setPassword} className="scope">
          <div className="field"><label htmlFor="pw">New password (at least 8 characters)</label><input id="pw" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
          <Submit>Save password</Submit>
        </ActionForm></section>
    </main>
  );
}
