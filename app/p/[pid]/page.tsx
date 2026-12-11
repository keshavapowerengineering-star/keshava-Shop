import { imageUrl } from "@/lib/images";
import Link from "next/link";
import { pagePrices } from "@/lib/pricing";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/shop";
import { getOptionInfo } from "@/lib/catalog";
import { RETIRED_PRODUCT } from "@/lib/catalogue-redirects";
import { SELLER } from "@/lib/config";
import { ProductCard, ProductPic } from "@/components/product-card";
import { PriceProvider, ProductBuy, Tabs } from "@/components/prices";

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
  if (!p) {
    if (RETIRED_PRODUCT[pid]) permanentRedirect(`/${RETIRED_PRODUCT[pid]}`);   // product lines merged into others
    notFound();
  }
  const c = categories.find((x) => x.id === p.category_id)!;
  const s = subcategories.find((x) => x.id === p.subcategory_id)!;
  const info = await getOptionInfo(p.id);
  const catNos = Object.keys(info).length > 0;
  let rel = products.filter((x) => x.subcategory_id === p.subcategory_id && x.id !== p.id).slice(0, 4);
  if (rel.length < 4) rel = rel.concat(products.filter((x) => x.category_id === p.category_id && x.id !== p.id && !rel.includes(x)).slice(0, 4 - rel.length));
  const wa = `${SELLER.whatsapp}?text=${encodeURIComponent(`Hi Keshava, I need a price for: ${p.name}. Rating/size: ___ . Quantity: ___ .`)}`;
  const subOf = (id: string) => subcategories.find((x) => x.id === id)?.name || "";
  const attrs = (
    <div className="attrs"><h4>Key Attributes:</h4><table><tbody>{p.specs.slice(0, 5).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table></div>
  );
  const pic = <div className="pd-pic"><ProductPic p={p} brand="" eager /><small>{p.image_path
    ? <>{p.image_credit || "Product photo"}. Shown for reference; the exact catalogue number is confirmed in the quote or order.</>
    : "Illustration. Make and model are confirmed in the quote or order."}</small></div>;
  const pp = await pagePrices(rel.map((x) => x.id), [p.id]);
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><Link href={`/${c.id}`}>{c.name}</Link><span>›</span><Link href={`/${c.id}?sub=${s.id}`}>{s.name}</Link><span>›</span><b>{p.name}</b></nav>
      <div className="wrap" style={{ paddingTop: 14, paddingBottom: 40 }}>
        <PriceProvider ids={[p.id]} cards={rel.map((x) => x.id)} initialLo={pp.initialLo} initialList={pp.initialList}>
          <ProductBuy id={p.id} catId={p.category_id} hasPhoto={!!p.image_path} photo={imageUrl(p.image_path)} icon={p.icon_svg} name={p.name} cat={c.name} sub={s.name} unit={p.unit} options={p.options} brands={p.brands || []} gst={Number(p.gst_rate)} pic={pic} attrs={attrs} wa={wa} info={catNos ? info : undefined} />
          <Tabs tabs={[
            { label: "Product Specifications", body: <table className="spec"><tbody>{p.specs.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}<tr><th scope="row">Unit</th><td>Per {p.unit}</td></tr>{p.brands?.length > 0 && <tr><th scope="row">Brands</th><td>{p.brands.join(", ")}</td></tr>}{p.hsn && <tr><th scope="row">HSN / SAC</th><td>{p.hsn}</td></tr>}<tr><th scope="row">GST</th><td>{Number(p.gst_rate)}%</td></tr></tbody></table> },
            { label: "Product Details", body: <><p>{p.short}</p>{p.options.length > 0 && (catNos
              ? <p>{p.options.length} catalogue numbers are listed above, with their prices. Other {p.brands?.[0] || ""} items on request.</p>
              : <p>Available ratings / sizes: {p.options.join(", ")}. Other ratings on request.</p>)}<p>Specifications are typical values; the exact make, rating and standard are confirmed in the quote or order. Supplied with GST invoice, e-way bill and test certificate where applicable. {p.unit === "job" ? "Done in our workshop or on site by our own team." : "Supply only, or supply with installation by our crew."}</p><p>Need help choosing? Send the duty, the existing make or a photo of the nameplate to <a href={`tel:${SELLER.tel}`}>{SELLER.phone}</a> or <a href={wa}>WhatsApp</a>.</p></> },
          ]} />
          <section className="related"><h2 className="h-sec">Related Products</h2><div className="pgrid">{rel.map((x) => <ProductCard key={x.id} p={x} sub={subOf(x.subcategory_id)} cat={c.name} />)}</div></section>
        </PriceProvider>
      </div>
    </main>
  );
}
