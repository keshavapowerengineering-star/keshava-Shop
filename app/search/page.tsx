import Link from "next/link";
import type { Metadata } from "next";
import { getCatalog, optionHits, searchProducts } from "@/lib/catalog";
import { SELLER } from "@/lib/config";
import { ProductCard } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
type Props = { searchParams: Promise<{ q?: string }> };

export default async function Search({ searchParams }: Props) {
  const q = ((await searchParams).q || "").slice(0, 100);
  const { categories, subcategories, products } = await getCatalog();
  const res = searchProducts(products, q);
  const hits = q ? res.reduce((n, p) => n + optionHits(p, q).length, 0) : 0;
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><b>Search{q ? `: ${q}` : ""}</b></nav>
      <div className="wrap" style={{ paddingTop: 14, paddingBottom: 40 }}>
        <section className="results">
          <div className="rbar"><p>{q ? <>Showing {res.length} product{res.length === 1 ? "" : "s"} for <b>“{q}”</b></> : "Type a product name, rating or code in the search box above."}</p></div>
          {hits > 0 && <p className="note">{hits} matching size{hits === 1 ? "" : "s"} or catalogue number{hits === 1 ? "" : "s"}: open a product to see them with prices.</p>}
          {res.length > 0 && <PriceProvider cards={res.map((p) => p.id)}><div className="pgrid">{res.map((p) => <ProductCard key={p.id} p={p} href={optionHits(p, q).length ? `/p/${p.id}?find=${encodeURIComponent(q)}` : undefined} sub={subcategories.find((s) => s.id === p.subcategory_id)?.name || ""} cat={categories.find((c) => c.id === p.category_id)?.name || ""} />)}</div></PriceProvider>}
          {q && !res.length && <p>Nothing matched. We may still be able to source it: <Link href="/quote">add it to a quote request</Link> or <a href={SELLER.whatsapp}>WhatsApp us</a>.</p>}
        </section>
      </div>
    </main>
  );
}
