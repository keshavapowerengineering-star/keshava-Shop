import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { SELLER } from "@/lib/config";
import { Icon, ProductCard } from "@/components/product-card";
import { BuyBox, PriceProvider } from "@/components/prices";

export const revalidate = 300;
export async function generateStaticParams() { return (await getCatalog()).products.map((p) => ({ pid: p.id })); }
type Props = { params: Promise<{ pid: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pid } = await params;
  const p = (await getCatalog()).products.find((x) => x.id === pid);
  if (!p) return {};
  return { title: p.name, description: `${p.name}: ${p.short} GST invoice and delivery to site in Odisha.`.slice(0, 158), alternates: { canonical: `/p/${p.id}` } };
}

export default async function ProductPage({ params }: Props) {
  const { pid } = await params;
  const { categories, subcategories, products } = await getCatalog();
  const p = products.find((x) => x.id === pid);
  if (!p) notFound();
  const c = categories.find((x) => x.id === p.category_id)!;
  const s = subcategories.find((x) => x.id === p.subcategory_id)!;
  let rel = products.filter((x) => x.subcategory_id === p.subcategory_id && x.id !== p.id).slice(0, 4);
  if (rel.length < 4) rel = rel.concat(products.filter((x) => x.category_id === p.category_id && x.id !== p.id && !rel.includes(x)).slice(0, 4 - rel.length));
  const isJob = p.unit === "job";
  const wa = `${SELLER.whatsapp}?text=${encodeURIComponent(`Hi Keshava, I need a price for: ${p.name}. Rating/size: ___ . Quantity: ___ .`)}`;
  const subOf = (id: string) => subcategories.find((x) => x.id === id)?.name || "";
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Supplies</Link><span>/</span><Link href={`/${c.id}`}>{c.name}</Link><span>/</span><Link href={`/${c.id}#${s.id}`}>{s.name}</Link></nav>
      <PriceProvider ids={[p.id, ...rel.map((x) => x.id)]}>
        <section className="pp">
          <div className="pp-pic"><Icon svg={p.icon_svg} className="pic big" /><span className="pp-note">Illustration. Make and model are confirmed in the quote or order.</span></div>
          <div className="pp-b"><span className="lab">{s.name}</span><h1>{p.name}</h1><p className="pp-lead">{p.short}</p>
            <BuyBox id={p.id} name={p.name} cat={c.name} unit={p.unit} options={p.options} gst={Number(p.gst_rate)} />
            <p><a className="btn wa" href={wa}>Ask on WhatsApp</a></p>
            <ul className="pp-ticks"><li>Business accounts see their own price; everyone else gets a GST quote, usually within one working day</li><li>GST invoice, e-way bill and test certificate where applicable</li><li>{isJob ? "Workshop or on-site, by our own team" : "Supply only, or supply with installation by our crew"}</li></ul></div>
        </section>
        <section className="sec pp-more">
          <div className="pp-spec"><h2>Specifications</h2><table className="spec"><tbody>{p.specs.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}<tr><th scope="row">Unit</th><td>Per {p.unit}</td></tr>{p.hsn && <tr><th scope="row">HSN / SAC</th><td>{p.hsn}</td></tr>}<tr><th scope="row">GST</th><td>{Number(p.gst_rate)}%</td></tr></tbody></table>
            <p className="note">Typical values. Exact ratings, make and standard are confirmed in the quote or order.</p></div>
          <div className="pp-side"><h2>Need help choosing?</h2><p>Send the duty, the existing make or a photo of the nameplate. Our engineers will match it.</p><p><a href={`tel:${SELLER.tel}`}>{SELLER.phone}</a></p><p><Link href="/quote">Upload a BOQ or list →</Link></p></div>
        </section>
        <section className="sec alt"><div className="sec-head"><span className="lab">Related products</span><h2>Often ordered with this</h2></div>
          <div className="pgrid">{rel.map((x) => <ProductCard key={x.id} p={x} sub={subOf(x.subcategory_id)} cat={c.name} />)}</div></section>
      </PriceProvider>
    </main>
  );
}
