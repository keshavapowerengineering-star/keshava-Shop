import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { allOffers } from "@/lib/offers";
import { OfferForm } from "@/components/offer-form";
import { deleteOffer } from "@/app/actions/offers";

export default async function EditOffer({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const o = (await allOffers().catch(() => [])).find((x) => x.id === id);
  if (!o) notFound();
  return (
    <section className="sec">
      <div className="sec-head"><span className="lab">Admin · Offers</span><h1>Edit offer</h1></div>
      <OfferForm o={o} />
      <form action={deleteOffer} className="danger-zone"><input type="hidden" name="id" value={o.id} /><button className="btn" type="submit">Delete this offer</button></form>
    </section>
  );
}
