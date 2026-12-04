import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import { SELLER } from "@/lib/config";
import { ProductCard, Icon } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";

export const revalidate = 300;

const HOW = [["01", "Send your list", "Add items here, upload a BOQ or indent, or WhatsApp it."], ["02", "GST quote", "Price, delivery time and GST, usually within one working day."],
  ["03", "Order online or with a PO", "Approved business accounts see their prices, order from the cart and pay by UPI, card, netbanking or bank transfer."],
  ["04", "Delivered to site", "With GST invoice, e-way bill and test certificates. Installation if you need it."]];
const INDS = [["Coal mines & CHPs", "Conveyor MCC spares, armoured cable, flood lights, dewatering pumps."], ["Steel plants", "High-bay lighting, motors, bearings, switchgear, PPE."],
  ["Ports & logistics", "Area lighting, earthing, cable, fire-fighting equipment."], ["Oil & gas depots", "Flameproof fittings and motors, glands, hydrant spares."],
  ["Power & substations", "HT cable, terminations, earthing material, test kits."], ["Factories & buildings", "Distribution boards, wires, LED fittings, extinguishers."]];

export default async function Home() {
  const { categories, subcategories, products } = await getCatalog();
  const popular = products.filter((p) => p.popular);
  const subName = (id: string) => subcategories.find((s) => s.id === id)?.name || "";
  const catName = (id: string) => categories.find((c) => c.id === id)?.name || "";
  const wa = `${SELLER.whatsapp}?text=${encodeURIComponent("Hi Keshava, I need a quote for these items:")}`;
  return (
    <main id="main">
      <section className="shero"><div className="sh-copy"><span className="lab">Keshava Industrial Supplies · Odisha</span><h1>Plant supplies, sourced and delivered.</h1>
        <p>{products.length} product types across switchgear, cables, lighting, motors, fire-fighting and safety. Business accounts see their own prices and order online; anyone can send a list for a GST quote.</p>
        <form className="sh-s" action="/search" method="get" role="search"><label className="vh" htmlFor="shq">Search products</label><input id="shq" name="q" type="search" placeholder="What do you need? e.g. 400 A MCCB" /><button className="btn solid" type="submit">Search</button></form>
        <div className="sh-tags"><span>Popular:</span>{["MCCB", "armoured cable", "high-bay", "flameproof", "bearing", "extinguisher"].map((t) => <Link key={t} href={`/search?q=${encodeURIComponent(t)}`}>{t[0].toUpperCase() + t.slice(1)}</Link>)}</div></div>
        <ul className="sh-usp"><li><b>GST invoice</b><span>Download it from your account with every order</span></li><li><b>Fast in Odisha</b><span>Cuttack, Bhubaneswar, Paradip, Angul–Talcher, Kalinganagar</span></li><li><b>Engineers, not just sellers</b><span>We install, test and repair what we supply</span></li><li><b>Your prices, online</b><span><Link href="/signup">Open a business account</Link> to order from the cart</span></li></ul>
      </section>
      <section className="sec"><div className="sec-head"><span className="lab">Shop by category</span><h2>Everything a plant runs short of</h2></div>
        <div className="ctiles">{categories.map((c) => {
          const subs = subcategories.filter((s) => s.category_id === c.id);
          const n = products.filter((p) => p.category_id === c.id).length;
          const first = products.find((p) => p.category_id === c.id);
          return (<div className="ctile" key={c.id}><Link className="ct-h" href={`/${c.id}`}><span className="ct-ic">{first && <Icon svg={first.icon_svg} />}</span><span><span className="lab">{n} product types</span><h3>{c.name}</h3></span></Link>
            <p>{c.blurb}</p><ul>{subs.map((s) => <li key={s.id}><Link href={`/${c.id}#${s.id}`}>{s.name}</Link></li>)}</ul><Link className="pc-v" href={`/${c.id}`}>View all →</Link></div>);
        })}</div></section>
      <section className="sec alt"><div className="sec-head"><span className="lab">Most requested</span><h2>Popular products</h2></div>
        <PriceProvider ids={popular.map((p) => p.id)}><div className="pgrid">{popular.map((p) => <ProductCard key={p.id} p={p} sub={subName(p.subcategory_id)} cat={catName(p.category_id)} />)}</div></PriceProvider></section>
      <section className="sec"><div className="sec-head"><span className="lab">How it works</span><h2>From your list to your site</h2></div><div className="flow four">{HOW.map(([a, b, c]) => <div className="fs" key={a}><b>{a}</b><h3>{b}</h3><p>{c}</p></div>)}</div></section>
      <section className="sec alt"><div className="sec-head"><span className="lab">Industries we supply</span><h2>Built around Odisha&#8217;s plants</h2></div><div className="cards three">{INDS.map(([a, b]) => <div className="card" key={a}><h3>{a}</h3><p>{b}</p></div>)}</div></section>
      <section className="sec"><div className="rfq-band"><div><span className="lab">Have a BOQ or indent?</span><h2>Upload it. We&#8217;ll quote the whole list.</h2><p>PDF, Excel or a photo of the list. We reply with a GST quote, usually within one working day.</p></div>
        <div className="hero-cta"><Link className="btn solid" href="/quote">Upload your list <span className="ar">→</span></Link><a className="btn wa" href={wa}>WhatsApp the list</a></div></div></section>
    </main>
  );
}
