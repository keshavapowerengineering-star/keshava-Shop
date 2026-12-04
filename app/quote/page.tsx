import Link from "next/link";
import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { SELLER, siteEmail } from "@/lib/config";
import { RfqForm } from "@/components/rfq-form";

export const metadata: Metadata = { title: "Request a quote", description: "Send your list of industrial supplies or upload a BOQ. We reply with a GST quote and deliver to your site in Odisha." };
export const dynamic = "force-dynamic";

export default async function QuotePage() {
  const me = await getMe().catch(() => null);
  const email = siteEmail();
  const prefill = me ? { name: me.profile.full_name || "", company: me.company?.name || "", phone: me.profile.phone || "", email: me.email, gstin: me.company?.gstin || "" } : null;
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Supplies</Link><span>/</span><b>Quote list</b></nav>
      <section className="sec"><div className="sec-head"><span className="lab">Request a quote</span><h1>Your quote list</h1><p>Check quantities, attach your BOQ if you have one, and send. We reply with a GST quote, usually within one working day.</p></div>
        <div className="cgrid"><div><RfqForm wa={SELLER.whatsapp} prefill={prefill} /></div>
          <div className="info"><div className="it"><span className="lab">Faster on the phone?</span><a href={`tel:${SELLER.tel}`}>{SELLER.phone}</a></div><div className="it"><span className="lab">WhatsApp your list</span><a href={SELLER.whatsapp}>Chat with us</a></div>
            {email && <div className="it"><span className="lab">Email</span><a href={`mailto:${email}`}>{email}</a></div>}
            <div className="it"><span className="lab">Ordering regularly?</span><span><Link href="/signup">Open a business account</Link> to see your prices and order from the cart.</span></div>
            <div className="it"><span className="lab">Good to know</span><span>Prices are confirmed in the quote. Cut cable and special-order items cannot be returned unless faulty.</span></div></div></div></section>
    </main>
  );
}
