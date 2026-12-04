import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireBuyer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { STATES } from "@/lib/gst";
import { cfEnv } from "@/lib/cashfree";
import { ActionForm, Submit } from "@/components/form";
import { checkout } from "@/app/actions/orders";
import { PaymentChoice, AddressChoice } from "@/components/checkout-bits";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Checkout() {
  const me = await requireBuyer("/checkout");
  const db = adminClient();
  const [{ count }, { data: addrs }] = await Promise.all([
    db.from("cart_items").select("id", { count: "exact", head: true }).eq("user_id", me.userId),
    db.from("company_addresses").select("*").eq("company_id", me.company.id).order("created_at"),
  ]);
  if (!count) redirect("/cart");
  return (
    <main id="main"><nav className="crumbs" aria-label="Breadcrumb"><Link href="/cart">Cart</Link><span>/</span><b>Checkout</b></nav>
      <section className="sec narrow-inner"><div className="sec-head"><span className="lab">{me.company.name}</span><h1>Checkout</h1><p>Bill to {me.company.name}{me.company.gstin ? `, GSTIN ${me.company.gstin}` : ""}, {me.company.city}, {STATES[me.company.state_code]}.</p></div>
        <ActionForm action={checkout} className="scope">
          <AddressChoice addrs={addrs || []} />
          <div className="row2"><div className="field"><label htmlFor="po">Your PO number (optional)</label><input id="po" name="po_number" maxLength={80} /></div><div /></div>
          <div className="field"><label htmlFor="nt">Notes for us (optional)</label><textarea id="nt" name="notes" rows={3} placeholder="Delivery window, gate pass, test certificates needed…" /></div>
          <PaymentChoice credit={me.company.credit_allowed ? me.company.credit_days : null} sandbox={cfEnv() === "sandbox"} />
          <Submit>Place order <span className="ar">→</span></Submit>
          <p className="note">GST is charged as CGST + SGST for delivery in Odisha and as IGST elsewhere. By placing the order you agree to our <Link href="/terms">terms of sale</Link>.</p>
        </ActionForm></section></main>
  );
}
