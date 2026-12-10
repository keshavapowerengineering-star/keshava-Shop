import Link from "next/link";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { cfEnv, cfConfigured } from "@/lib/cashfree";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const env = cfEnv();
  return (
    <main id="main" className="admin">
      <div className="acc-bar"><div><span className="lab">Keshava staff</span><b>{me.profile.full_name || me.email}</b></div>
        <nav aria-label="Admin">{[["/admin", "Dashboard"], ["/admin/orders", "Orders"], ["/admin/rfqs", "RFQs"], ["/admin/quotes", "Quotes"], ["/admin/companies", "Customers & account prices"], ["/admin/prices", "List prices"], ["/admin/products", "Products"], ["/admin/offers", "Offers"], ["/admin/export", "Export"], ["/admin/health", "Health"]].map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}</nav>
        <span className={`pill ${env === "sandbox" ? "s-pending" : "s-paid"}`} title="Payment gateway mode">{cfConfigured() ? `Cashfree: ${env === "sandbox" ? "TEST mode" : "LIVE"}` : "Cashfree: not set up"}</span></div>
      {children}
    </main>
  );
}
