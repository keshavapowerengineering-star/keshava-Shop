import Link from "next/link";
import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { requireBuyer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { cfEnv } from "@/lib/cashfree";
import { inr } from "@/lib/money";
import { PayButton } from "@/components/pay-button";

export const metadata: Metadata = { title: "Pay for your order", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Pay({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ failed?: string; e?: string }> }) {
  const { id } = await params; const { failed, e } = await searchParams;
  const me = await requireBuyer(`/pay/${id}`);
  const { data: o } = await adminClient().from("orders").select("id,number,total,status,payment_status").eq("id", id).eq("company_id", me.company.id).maybeSingle();
  if (!o) notFound();
  if (o.payment_status === "paid" || o.status === "cancelled") redirect(`/account/orders/${o.id}`);
  return (
    <main id="main" className="narrow"><section className="sec">
      <div className="sec-head"><span className="lab">Order {o.number}</span><h1>Pay {inr(o.total)}</h1><p>UPI, card or netbanking through Cashfree Payments. You come back here when it is done.</p></div>
      {cfEnv() === "sandbox" && <p className="notice testtag">Test mode: this uses Cashfree&#8217;s sandbox and no real money is taken.</p>}
      {e && <p className="notice err">Your order is placed, but the payment window did not open: {e.slice(0, 200)} Please try again below.</p>}
      {failed && <p className="notice err">The payment did not go through. You can try again, or choose bank transfer by calling us.</p>}
      <PayButton orderId={o.id} label={`Pay ${inr(o.total)}`} />
      <p className="note"><Link href={`/account/orders/${o.id}`}>View the order</Link> · You can also pay later from Account → Orders.</p>
    </section></main>
  );
}
