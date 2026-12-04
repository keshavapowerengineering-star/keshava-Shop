import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";

export const revalidate = 300;
export async function generateStaticParams() { return (await getCatalog()).categories.map((c) => ({ cid: c.id })); }
type Props = { params: Promise<{ cid: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cid } = await params;
  const c = (await getCatalog()).categories.find((x) => x.id === cid);
  if (!c) return {};
  return { title: `${c.name} supplier in Odisha`, description: `${c.name} for plants and sites in Odisha. ${c.blurb} GST invoice and delivery to site.`.slice(0, 158), alternates: { canonical: `/${c.id}` } };
}

export default async function CategoryPage({ params }: Props) {
  const { cid } = await params;
  const { categories, subcategories, products } = await getCatalog();
  const c = categories.find((x) => x.id === cid);
  if (!c) notFound();
  const subs = subcategories.filter((s) => s.category_id === c.id);
  const items = products.filter((p) => p.category_id === c.id);
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Supplies</Link><span>/</span><b>{c.name}</b></nav>
      <section className="chead"><div><span className="lab">{items.length} product types</span><h1>{c.name}</h1><p>{c.blurb} Add items to your quote list, or log in to see your prices.</p></div>
        <div className="ch-art" aria-hidden="true"><svg viewBox="260 110 720 400" preserveAspectRatio="xMidYMid meet" dangerouslySetInnerHTML={{ __html: c.art_svg }} /></div></section>
      <section className="sec cat-wrap">
        <aside className="cat-side"><span className="lab">In this category</span>
          <nav className="cs-links">{subs.map((s) => <a key={s.id} href={`#${s.id}`}>{s.name} <small>{items.filter((p) => p.subcategory_id === s.id).length}</small></a>)}</nav>
          <Link className="btn solid" href="/quote">Open quote list <span className="ar">→</span></Link>
          <span className="lab" style={{ marginTop: 28 }}>Other categories</span>
          <nav className="cs-links o">{categories.filter((x) => x.id !== c.id).map((x) => <Link key={x.id} href={`/${x.id}`}>{x.name}</Link>)}</nav></aside>
        <div className="cat-main"><PriceProvider ids={items.map((p) => p.id)}>
          {subs.map((s) => (
            <section className="subcat" id={s.id} key={s.id}><div className="sc-h"><h2>{s.name}</h2><p>{s.description}</p></div>
              <div className="pgrid two">{items.filter((p) => p.subcategory_id === s.id).map((p) => <ProductCard key={p.id} p={p} sub={s.name} cat={c.name} />)}</div></section>
          ))}</PriceProvider>
          <p className="note">Products are listed by type. We quote the make and model that suit your need, or the one your specification names. Specifications are typical and confirmed in the quote.</p></div>
      </section>
    </main>
  );
}
