import Link from "next/link";
import type { Metadata } from "next";
import { getCatalog, searchProducts } from "@/lib/catalog";
import { SELLER } from "@/lib/config";
import { ProductCard } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
type Props = { searchParams: Promise<{ q?: string }> };

export default async function Search({ searchParams }: Props) {
  const q = ((await searchParams).q || "").slice(0, 100);
  const { categories, subcategories, products } = await getCatalog();
  const res = searchProducts(products, q);
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Supplies</Link><span>/</span><b>Search</b></nav>
      <section className="sec"><div className="sec-head"><span className="lab">Search</span><h1>{q ? `Results for “${q}”` : "Search products"}</h1><p>{q ? `${res.length} product type${res.length === 1 ? "" : "s"} found.` : "Type a product, rating or use."}</p></div>
        <form className="sh-s" action="/search" method="get" role="search"><label className="vh" htmlFor="srq">Search products</label><input id="srq" name="q" type="search" defaultValue={q} placeholder="e.g. 400 A MCCB" /><button className="btn solid" type="submit">Search</button></form>
        {res.length > 0 && <PriceProvider ids={res.map((p) => p.id)}><div className="pgrid" style={{ marginTop: 28 }}>{res.map((p) => <ProductCard key={p.id} p={p} sub={subcategories.find((s) => s.id === p.subcategory_id)?.name || ""} cat={categories.find((c) => c.id === p.category_id)?.name || ""} />)}</div></PriceProvider>}
        {q && !res.length && <p style={{ marginTop: 28 }}>Nothing matched. We may still be able to source it: <Link href="/quote">add it to a quote request</Link> or <a href={SELLER.whatsapp}>WhatsApp us</a>.</p>}
      </section>
    </main>
  );
}
