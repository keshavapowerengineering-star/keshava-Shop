import Link from "next/link";
import { pagePrices } from "@/lib/pricing";
import { redirect } from "next/navigation";
import { itemId, ITEM_ID_RE } from "@/lib/item-id";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/shop";
import { optionHits, searchProducts } from "@/lib/catalog";
import { SELLER } from "@/lib/config";
import { ProductCard } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
type Props = { searchParams: Promise<{ q?: string }> };

export default async function Search({ searchParams }: Props) {
  const q = ((await searchParams).q || "").slice(0, 100);
  const { categories, subcategories, products } = await getCatalog();
  // A Keshava item ID (KIS-ABCP-7K3QF2X): open that product with that catalogue number / size and brand chosen.
  const kid = q.trim().toUpperCase();
  if (ITEM_ID_RE.test(kid)) {
    for (const p of products) for (const o of p.options.length ? p.options : [""]) for (const b of p.brands?.length ? p.brands : [""])
      if (itemId(p.id, o, b, p.category_id) === kid) redirect(`/p/${p.id}?find=${kid}`);
  }
  const res = searchProducts(products, q, {
    sub: Object.fromEntries(subcategories.map((s) => [s.id, s.name])), cat: Object.fromEntries(categories.map((c) => [c.id, c.name])) });
  // sub-categories that the search names ("mccb", "surge protection", "house wire"), offered as shortcuts
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const subHits = words.length ? subcategories.filter((s) => {
    const t = `${s.name} ${categories.find((c) => c.id === s.category_id)?.name || ""}`.toLowerCase();
    return words.every((w) => t.includes(w) || (w.length > 3 && t.includes(w.replace(/e?s$/, "")))) && products.some((p) => p.subcategory_id === s.id);
  }).slice(0, 6) : [];
  const hits = q ? res.reduce((n, p) => n + optionHits(p, q).length, 0) : 0;
  const pp = await pagePrices(res.map((p) => p.id));
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><b>Search{q ? `: ${q}` : ""}</b></nav>
      <div className="wrap" style={{ paddingTop: 14, paddingBottom: 40 }}>
        <section className="results">
          <div className="rbar"><p>{q ? <>Showing {res.length} product{res.length === 1 ? "" : "s"} for <b>“{q}”</b></> : "Type a product name, rating or code in the search box above."}</p></div>
          {subHits.length > 0 && <p className="subhits">Browse: {subHits.map((s) => <Link key={s.id} className="chip" href={`/${s.category_id}?sub=${s.id}`}>{s.name}</Link>)}</p>}
          {hits > 0 && <p className="note">{hits} matching size{hits === 1 ? "" : "s"} or catalogue number{hits === 1 ? "" : "s"}: open a product to see them with prices.</p>}
          {res.length > 0 && <PriceProvider cards={res.map((p) => p.id)} initialLo={pp.initialLo}><div className="pgrid">{res.map((p) => <ProductCard key={p.id} p={p} href={optionHits(p, q).length ? `/p/${p.id}?find=${encodeURIComponent(q)}` : undefined} sub={subcategories.find((s) => s.id === p.subcategory_id)?.name || ""} cat={categories.find((c) => c.id === p.category_id)?.name || ""} />)}</div></PriceProvider>}
          {q && !res.length && <p>Nothing matched. We may still be able to source it: <Link href="/quote">add it to a quote request</Link> or <a href={SELLER.whatsapp}>WhatsApp us</a>.</p>}
        </section>
      </div>
    </main>
  );
}
