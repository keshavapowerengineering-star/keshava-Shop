import Link from "next/link";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/shop";
import { pagePrices } from "@/lib/pricing";
import { liveOffers, safeSavings } from "@/lib/offers";
import { OfferBanner } from "@/components/offer-banner";
import { ProductCard } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";

export const metadata: Metadata = {
  title: "Offers and best prices on electrical supplies",
  description: "Current offers and the biggest savings off ABB, Siemens, Legrand, Polycab, Finolex and Bonfiglioli list prices, with GST invoices and delivery across Odisha.",
};
export const revalidate = 300;

export default async function Offers() {
  const [offers, sv, { products, categories, subcategories }] = await Promise.all([liveOffers(), safeSavings(), getCatalog()]);
  const top = sv.products.slice(0, 12).map((s) => ({ s, p: products.find((p) => p.id === s.id)! })).filter((x) => x.p);
  const best = sv.products[0]?.pct || 0;
  const pp = await pagePrices(top.map((x) => x.p.id));
  const subName = (id: string) => subcategories.find((s) => s.id === id)?.name || "";
  const catName = (id: string) => categories.find((c) => c.id === id)?.name || "";
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><b>Offers</b></nav>
      <div className="wrap offers-page">
        <header className="offer-hero">
          <div className="oh-text">
            <span className="lab">Offers &amp; best prices</span>
            <h1>{best ? <>Save up to <em>{best}%</em> off list prices</> : <>Offers and best prices</>}</h1>
            <p>Real discounts off the brands&#8217; own list prices, worked out from today&#8217;s price lists, plus our current offers. Every order comes with a GST invoice in your company&#8217;s name.</p>
            <div className="oh-cta"><a className="btn" href="#savings">See the biggest savings ↓</a><Link className="btn ghost" href="/quote">Bulk quote →</Link></div>
          </div>
          {sv.products.length > 0 && <dl className="oh-stats">
            <div><dt>Product lines below list price</dt><dd>{sv.products.length}</dd></div>
            <div><dt>Sizes and catalogue numbers discounted</dt><dd>{sv.products.reduce((n, s) => n + s.items, 0).toLocaleString("en-IN")}</dd></div>
            {sv.brands.length > 1 && <div><dt>Brands</dt><dd>{sv.brands.length}</dd></div>}
          </dl>}
        </header>

        {offers.length > 0 && <section className="ofr-sec" aria-labelledby="cur-h">
          <h2 className="h-sec" id="cur-h">Current offers</h2>
          <div className="ofr-grid">{offers.map((o, i) => <OfferBanner key={o.id} o={o} big={i === 0} />)}</div>
        </section>}

        {sv.brands.length > 0 && <section className="ofr-sec" aria-labelledby="br-h">
          <h2 className="h-sec" id="br-h">Savings by brand</h2>
          <div className="brand-saves">{sv.brands.map((b) => <Link key={b.brand} href={`/search?q=${encodeURIComponent(b.brand)}`} className="bsave">
            <b>{b.brand}</b><span>up to <em>{b.pct}%</em> off list</span><small>{b.items.toLocaleString("en-IN")} items</small></Link>)}</div>
        </section>}

        {top.length > 0 ? <section className="ofr-sec" id="savings" aria-labelledby="sv-h">
          <h2 className="h-sec" id="sv-h">Biggest savings right now</h2>
          <PriceProvider cards={top.map((x) => x.p.id)} initialLo={pp.initialLo}>
            <div className="pgrid save-grid">{top.map(({ s, p }) => <div key={p.id} className="save-card">
              <span className="save-tag">Up to {s.pct}% off list</span>
              <ProductCard p={p} sub={subName(p.subcategory_id)} cat={catName(p.category_id)} />
            </div>)}</div>
          </PriceProvider>
          <p className="note">“Off list” compares our price with the brand&#8217;s published list price for the same item, both before GST. Account prices for approved companies can be lower still.</p>
        </section> : !offers.length && <p className="notice">There are no offers at the moment. <Link href="/">Browse the catalogue</Link> or <Link href="/quote">ask us for a quote</Link>.</p>}
      </div>
    </main>
  );
}
