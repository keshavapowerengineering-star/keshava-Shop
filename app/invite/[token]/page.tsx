import Link from "next/link";
import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { acceptInvite } from "@/app/actions/account";

export const metadata: Metadata = { title: "Join your company account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = /^[0-9a-f-]{36}$/.test(token);
  const { data: inv } = valid ? await adminClient().from("company_invites").select("email,expires_at,accepted_at,companies(name)").eq("token", token).maybeSingle() : { data: null };
  const me = await getMe();
  const co = (inv?.companies as unknown as { name: string } | null)?.name;
  const dead = !inv || inv.accepted_at || new Date(inv.expires_at) < new Date();
  return (
    <main id="main" className="narrow"><section className="sec">
      <div className="sec-head"><span className="lab">Invitation</span><h1>{dead ? "This invite is no longer valid" : `Join ${co}`}</h1></div>
      {dead ? <p>Ask your colleague to send a new invite from Account → Company &amp; team.</p>
        : !me ? <><p>This invite is for <b>{inv.email}</b>. Create your login with that email, or log in if you already have one.</p>
            <div className="hero-cta"><Link className="btn solid" href={`/signup?email=${encodeURIComponent(inv.email)}&next=/invite/${token}`}>Create login</Link><Link className="btn" href={`/login?next=/invite/${token}`}>Log in</Link></div></>
        : <ActionForm action={acceptInvite} className="scope"><input type="hidden" name="token" value={token} /><p>You are logged in as <b>{me.email}</b>.</p><Submit>Join {co} <span className="ar">→</span></Submit></ActionForm>}
    </section></main>
  );
}
