import type { Metadata } from "next";
import { SELLER } from "@/lib/config";

export const metadata: Metadata = { title: "Terms of sale" };

export default function Terms() {
  const S = ({ h, children }: { h: string; children: React.ReactNode }) => <><h2>{h}</h2>{children}</>;
  return (
    <main id="main" className="narrow"><section className="sec prose">
      <div className="sec-head"><span className="lab">Keshava Industrial Supplies</span><h1>Terms of sale</h1><p>These terms apply to orders placed on shop.keshavapower.in with {SELLER.name}, {SELLER.address}, {SELLER.city} {SELLER.pincode}, {SELLER.stateName} (GSTIN {SELLER.gstin}).</p></div>
      <p className="notice">Draft for the owner to review with a lawyer before going live.</p>
      <S h="Who can order online">Business accounts approved by us can order at the prices shown in their account. Anyone can ask for a quote.</S>
      <S h="Products and makes"><p>Products are listed by type. The make and model are the ones stated in your quote or order, or an equivalent that meets your specification. Specifications on the site are typical values.</p></S>
      <S h="Prices and GST"><p>Prices are per unit and exclude GST. GST is charged at the applicable rate: CGST + SGST for delivery within Odisha, IGST elsewhere. Freight and installation are extra unless your quote includes them.</p></S>
      <S h="Payment"><p>Online payments are processed by Cashfree Payments. For bank transfer, we place the order with our supplier once the payment reaches us. Credit terms apply only where agreed in writing.</p></S>
      <S h="Sourcing and delivery"><p>We source most items from authorised dealers after your order is confirmed. We tell you the expected delivery date when we confirm the order. Delays at the dealer or in transport are passed on to you as soon as we know.</p></S>
      <S h="Cancellations and returns"><p>You can cancel an order online before payment. After we have ordered from our supplier, cancellation is subject to the supplier accepting it. Cut-length cable and special-order items cannot be returned unless faulty. Faulty or wrongly supplied items are replaced or refunded after inspection; please report them within 7 days of delivery.</p></S>
      <S h="Refunds"><p>Approved refunds of online payments go back to the original payment method, normally within 7 working days.</p></S>
      <S h="Invoices"><p>A GST tax invoice is issued for every order and can be downloaded from your account.</p></S>
      <S h="Jurisdiction"><p>Subject to Cuttack jurisdiction.</p></S>
      <S h="Contact"><p>{SELLER.phone} · <a href={SELLER.whatsapp}>WhatsApp</a></p></S>
    </section></main>
  );
}
