import Link from "next/link";
import { pagePrices } from "@/lib/pricing";
import { liveOffers, safeSavings } from "@/lib/offers";
import { OfferBanner } from "@/components/offer-banner";
import { getCatalog } from "@/lib/shop";
import { SELLER } from "@/lib/config";
import { ProductCard, ProductPic } from "@/components/product-card";
import { SUB_ART } from "@/lib/tile-art";
import { PriceProvider } from "@/components/prices";
import { I } from "@/components/icons";

export const revalidate = 300;

export default async function Home() {
  const { categories, subcategories, products } = await getCatalog();
  const popular = products.filter((p) => p.popular).slice(0, 12);
  const subName = (id: string) => subcategories.find((s) => s.id === id)?.name || "";
  const catName = (id: string) => categories.find((c) => c.id === id)?.name || "";
  const wa = `${SELLER.whatsapp}?text=${encodeURIComponent("Hi Keshava, I need a quote for these items:")}`;
  const [pp, offers, sv] = await Promise.all([pagePrices(popular.map((p) => p.id)), liveOffers(), safeSavings()]);
  const homeOffers = offers.filter((o) => o.on_home).slice(0, 2);
  const best = sv.products[0]?.pct || 0;
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><b>Industrial supplies for plants across Odisha</b></nav>
      <div className="wrap">
        {homeOffers.length > 0 && <div className={`ofr-grid home${homeOffers.length === 1 ? " one" : ""}`}>{homeOffers.map((o, i) => <OfferBanner key={o.id} o={o} big={i === 0} />)}</div>}
        <div className="banners">
          <Link className="bnr" href="/signup"><h2>Business Accounts</h2><p>Your company&#8217;s own prices, for every user in your team</p><span className="ob">Explore →</span><span className="art" aria-hidden="true">{I.shield}</span></Link>
          <Link className="bnr g" href="/quote"><h2>Quick Order</h2><p>Send your list or BOQ in a few clicks</p><span className="ob">Order now →</span><span className="art" aria-hidden="true">{I.list}</span></Link>
          <Link className="bnr v" href="/account"><h2>Orders &amp; Invoices</h2><p>Track orders and download GST invoices</p><span className="ob">Go to dashboard →</span><span className="art" aria-hidden="true">{I.grid}</span></Link>
          {best > 0 && <Link className="bnr o" href="/offers"><h2>Offers</h2><p>Save up to {best}% off the brands&#8217; list prices</p><span className="ob">See offers →</span><span className="art" aria-hidden="true">{I.tag}</span></Link>}
        </div>

        <h2 className="h-sec" id="categories">Explore Categories</h2>
        <div className="cat-groups">{categories.map((c) => {
          const subs = subcategories.filter((s) => s.category_id === c.id && products.some((p) => p.subcategory_id === s.id));
          if (!subs.length) return null;
          return <section key={c.id} className="cat-group" aria-labelledby={`cg-${c.id}`}>
            <div className="cg-head"><h3 id={`cg-${c.id}`}><Link href={`/${c.id}`}>{c.name}</Link></h3><p>{c.blurb}</p><Link className="cg-all" href={`/${c.id}`}>View all →</Link></div>
            <div className="tiles">{subs.map((s) => {
              const inSub = products.filter((p) => p.subcategory_id === s.id);
              const first = inSub.find((p) => p.image_path) || inSub[0];
              const art = SUB_ART[s.id];   // every sub-category has a 3D picture (scripts/tile_art.py); a new one falls back to a product's drawing
              return <Link key={s.id} className="tile" href={`/${c.id}?sub=${s.id}`}>{art
                ? <span className="ti art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
                : <span className="ti"><ProductPic p={first} className="tpic" brand="" /></span>}{s.name}</Link>;
            })}</div>
          </section>;
        })}</div>

        <div className="usp">
          <div>{I.gst}<b>GST invoice</b><span>Claim input credit on every order</span></div>
          <div>{I.truck}<b>Delivered to site</b><span>Cuttack, Paradip, Angul–Talcher, Kalinganagar and across Odisha</span></div>
          <div>{I.box}<b>Sourced to your spec</b><span>The make and rating your specification asks for</span></div>
          <div>{I.wrench}<b>Install &amp; repair</b><span>Our own engineers install, test and repair</span></div>
        </div>

        <h2 className="h-sec">Popular Products</h2>
        <PriceProvider cards={popular.map((p) => p.id)} initialLo={pp.initialLo}><div className="pgrid">{popular.map((p) => <ProductCard key={p.id} p={p} sub={subName(p.subcategory_id)} cat={catName(p.category_id)} />)}</div></PriceProvider>

        <div className="rfq-band"><div><h2>Have a BOQ or indent?</h2><p>Upload it as PDF, Excel or a photo. We reply with a GST quote, usually within one working day.</p></div>
          <div className="hero-cta"><Link className="btn solid" href="/quote">{I.upload} Upload your list</Link><a className="btn wa" href={wa}>WhatsApp the list</a></div></div>
      </div>
    </main>
  );
}
