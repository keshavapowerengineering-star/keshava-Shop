import Link from "next/link";
import { STATES } from "@/lib/gst";
import type { Address } from "@/lib/types";

export function AddressChoice({ addrs }: { addrs: Address[] }) {
  return (
    <fieldset className="field radios"><legend>Deliver to</legend>
      {addrs.map((a, i) => <label key={a.id} className="radio"><input type="radio" name="address_id" value={a.id} defaultChecked={i === 0} required />
        <span><b>{a.label}</b> — {a.address}, {a.city} {a.pincode}, {STATES[a.state_code]}</span></label>)}
      <p className="note"><Link href="/account/company">Add another delivery address</Link></p>
    </fieldset>
  );
}

export function PaymentChoice({ credit, sandbox }: { credit: number | null; sandbox: boolean }) {
  return (
    <fieldset className="field radios"><legend>Payment</legend>
      <label className="radio"><input type="radio" name="payment_method" value="online" defaultChecked required /><span><b>Pay online now</b> — UPI, card or netbanking through Cashfree.{sandbox && <em className="testtag"> Test mode: no real money is taken.</em>}</span></label>
      <label className="radio"><input type="radio" name="payment_method" value="bank_transfer" /><span><b>Bank transfer (NEFT / RTGS)</b> — we send our bank details with the order confirmation; we order from the dealer once the payment arrives.</span></label>
      {credit !== null && <label className="radio"><input type="radio" name="payment_method" value="credit" /><span><b>Against invoice</b> — your account has {credit}-day credit terms.</span></label>}
    </fieldset>
  );
}
