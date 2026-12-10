import Link from "next/link";
import { PasswordField } from "./password-field";
import { SELLER } from "@/lib/config";
export { PasswordField };

const PERKS: [string, string][] = [
  ["Your company’s prices", "List prices for everyone; account prices once we approve your company."],
  ["Order and pay online", "UPI, cards or netbanking through Cashfree, bank transfer, or credit terms."],
  ["GST invoices", "Made out to your company and GSTIN, ready to download for input credit."],
  ["Track, re-order, quote", "Follow each order to site, re-order in one click, and send BOQs for a quote."],
  ["One account for your team", "Invite colleagues to the same company account."],
];

/** Shared look of the login, sign-up and password pages: a brand panel beside the form card. */
export function AuthShell({ tab, title, intro, children }: { tab?: "login" | "signup"; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main id="main" className="auth">
      <div className="auth-grid">
        <section className="auth-brand" aria-label="Why open a business account">
          <span className="lab">Keshava business account</span>
          <h2>Electrical supplies for your sites, priced for your company.</h2>
          <ul>{PERKS.map(([b, t]) => <li key={b}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg><span><b>{b}</b>{t}</span></li>)}</ul>
          <p className="auth-brands">ABB · Siemens · Legrand · Polycab · Finolex · Bonfiglioli</p>
          <p className="auth-help">Need help? Call <a href={`tel:${SELLER.tel}`}>{SELLER.phone}</a> or <Link href="/quote">send a quote request</Link> without an account.</p>
        </section>
        <section className="auth-card" aria-labelledby="auth-h">
          {tab && <nav className="auth-tabs" aria-label="Log in or open an account">
            <Link href="/login" aria-current={tab === "login" ? "page" : undefined}>Log in</Link>
            <Link href="/signup" aria-current={tab === "signup" ? "page" : undefined}>Open an account</Link>
          </nav>}
          <h1 id="auth-h">{title}</h1>
          {intro && <p className="auth-intro">{intro}</p>}
          {children}
        </section>
      </div>
    </main>
  );
}
