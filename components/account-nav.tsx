import Link from "next/link";
import type { Me } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

export function AccountNav({ me, cur }: { me: Me; cur: string }) {
  const links: [string, string][] = [["/account", "Overview"], ["/account/orders", "Orders & invoices"], ["/account/quotes", "Quotes"], ["/account/company", "Company & team"], ["/account/password", "Password"]];
  return (
    <div className="acc-bar">
      <div><span className="lab">{me.company ? me.company.name : "Your account"}</span><b>{me.profile.full_name || me.email}</b></div>
      <nav aria-label="Account">{links.map(([h, l]) => <Link key={h} href={h} className={cur === h ? "cur" : undefined}>{l}</Link>)}
        {me.profile.is_staff && <Link href="/admin">Admin</Link>}
        <form action={logout}><button type="submit" className="linkish">Log out</button></form></nav>
    </div>
  );
}

export function StatusPill({ s, label }: { s: string; label?: string }) {
  return <span className={`pill s-${s}`}>{label || s.replace(/_/g, " ")}</span>;
}
