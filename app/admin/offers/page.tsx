import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { allOffers, showDate } from "@/lib/offers";
import { OfferForm } from "@/components/offer-form";
import { OfferBanner } from "@/components/offer-banner";

export default async function AdminOffers({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireStaff();
  const { saved } = await searchParams;
  let offers: Awaited<ReturnType<typeof allOffers>> = [], missing = false;
  try { offers = await allOffers(); } catch { missing = true; }
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const state = (o: (typeof offers)[number]) => !o.active ? "Off" : o.starts_on && o.starts_on > today ? `Starts ${showDate(o.starts_on)}` : o.ends_on && o.ends_on < today ? "Ended" : "Live";
  return (
    <section className="sec">
      <div className="sec-head"><span className="lab">Admin</span><h1>Offers &amp; banners</h1>
        <p>Offers show on the <Link href="/offers">Offers page</Link> and, if you tick it, on the home page, between their start and end dates. The &#8220;Biggest savings&#8221; on the Offers page are worked out from the price lists by themselves.</p></div>
      {missing && <p className="notice err">The offers table is not set up yet. On your computer run <code>npm run load:all</code> (or run <code>supabase/migrations/0007_offers.sql</code> in the SQL editor).</p>}
      {saved && <p className="notice okm">Saved. The shop shows the change within a minute.</p>}
      {offers.length > 0 && <div className="admin-offers">{offers.map((o) => <div key={o.id} className="ao-row">
        <OfferBanner o={o} />
        <div className="ao-meta"><span className={`pill ${state(o) === "Live" ? "s-paid" : state(o) === "Off" || state(o) === "Ended" ? "s-cancelled" : "s-pending"}`}>{state(o)}</span>
          <span>{o.on_home ? "On the home page too" : "Offers page only"}{o.ends_on ? ` · till ${showDate(o.ends_on)}` : ""}</span>
          <Link className="btn sm" href={`/admin/offers/${o.id}`}>Edit</Link></div>
      </div>)}</div>}
      <h2>Add an offer</h2>
      <OfferForm />
    </section>
  );
}
