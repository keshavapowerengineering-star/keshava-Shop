import Link from "next/link";
import { pagePrices } from "@/lib/pricing";
import { notFound, permanentRedirect } from "next/navigation";
import { OLD_CATEGORY, OLD_SUB } from "@/lib/catalogue-redirects";
import type { Metadata } from "next";
import { getCatalog } from "@/lib/shop";
import { ProductCard } from "@/components/product-card";
import { PriceProvider } from "@/components/prices";
import { I } from "@/components/icons";
import { SortSelect } from "@/components/sort-select";
import type { Product } from "@/lib/types";

type Props = { params: Promise<{ cid: string }>; searchParams: Promise<{ sub?: string; sort?: string; view?: string; unit?: string; brand?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cid } = await params;
  const c = (await getCatalog()).categories.find((x) => x.id === cid);
  if (!c) return {};
  return { title: `${c.name} supplier in Odisha`, description: `${c.name} for plants and sites in Odisha. ${c.blurb} GST invoice and delivery to site.`.slice(0, 158), alternates: { canonical: `/${c.id}` } };
}

const SORTS: Record<string, [string, (a: Product, b: Product) => number]> = {
  relevance: ["Relevance", () => 0],
  name: ["Name: A to Z", (a, b) => a.name.localeCompare(b.name)],
  popular: ["Most requested", (a, b) => Number(b.popular) - Number(a.popular)],
};

export default async function CategoryPage({ params, searchParams }: Props) {
  const { cid } = await params;
  const sp = await searchParams;
  const { categories, subcategories, products } = await getCatalog();
  // old addresses (before the December 2026 reorganisation) go to where their products are now
  const wantSub = sp.sub ? OLD_SUB[sp.sub] || sp.sub : undefined;
  const subHome = wantSub ? subcategories.find((s) => s.id === wantSub) : undefined;
  const newCid = subHome?.category_id || OLD_CATEGORY[cid] || cid;
  if (newCid !== cid || wantSub !== sp.sub) {
    if (!categories.some((x) => x.id === newCid)) notFound();
    const u = new URLSearchParams(Object.entries({ ...sp, sub: subHome ? wantSub : undefined }).filter(([, v]) => v) as [string, string][]).toString();
    permanentRedirect(`/${newCid}${u ? "?" + u : ""}`);
  }
  const c = categories.find((x) => x.id === cid);
  if (!c) notFound();
  const all = products.filter((p) => p.category_id === c.id);
  const subs = subcategories.filter((s) => s.category_id === c.id && all.some((p) => p.subcategory_id === s.id));   // empty ones hidden
  const sub = subs.find((s) => s.id === sp.sub);
  const units = Array.from(new Set(all.map((p) => p.unit)));
  const brands = Array.from(new Set(all.flatMap((p) => p.brands || []))).sort((a, b) => a.localeCompare(b));
  const sort = SORTS[sp.sort || ""] ? sp.sort! : "relevance";
  let items = all.filter((p) => (!sub || p.subcategory_id === sub.id) && (!sp.unit || p.unit === sp.unit) && (!sp.brand || (p.brands || []).includes(sp.brand)));
  if (sort === "relevance") items = subs.flatMap((s) => items.filter((p) => p.subcategory_id === s.id));
  else items = [...items].sort(SORTS[sort][1]);
  const list = sp.view === "list";
  const q = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams(Object.entries({ sub: sp.sub, sort: sp.sort, view: sp.view, unit: sp.unit, brand: sp.brand, ...patch }).filter(([, v]) => v) as [string, string][]);
    const s = u.toString(); return `/${c.id}${s ? "?" + s : ""}`;
  };
  const pp = await pagePrices(items.map((p) => p.id));
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span>{sub ? <><Link href={`/${c.id}`}>{c.name}</Link><span>›</span><b>{sub.name}</b></> : <b>{c.name}</b>}</nav>
      <div className="wrap" style={{ paddingTop: 10, paddingBottom: 40 }}>
        <header className="cat-hero">
          <div className="ch-text"><span className="lab">{all.length} product line{all.length === 1 ? "" : "s"}</span><h1>{sub ? sub.name : c.name}</h1><p>{(sub && sub.description) || c.blurb}</p></div>
          <nav className="subchips" aria-label="Sub-categories">
            <Link className={sub ? "chip" : "chip on"} href={`/${c.id}`}>All</Link>
            {subs.map((s) => <Link key={s.id} className={sub?.id === s.id ? "chip on" : "chip"} href={`/${c.id}?sub=${s.id}`}>{s.name}</Link>)}
          </nav>
        </header>
        <div className="listing">
          <aside className="filters" aria-label="Filters"><h2>Filters</h2>
            <details open><summary>Sub Categories</summary><div className="opts">
              {subs.map((s) => <Link key={s.id} className={sub?.id === s.id ? "on" : ""} href={q({ sub: sub?.id === s.id ? undefined : s.id })}>{s.name}<small>{all.filter((p) => p.subcategory_id === s.id).length}</small></Link>)}</div></details>
            {brands.length > 0 && <details open={!!sp.brand}><summary>Brand</summary><div className="opts">
              {brands.map((b) => <Link key={b} className={sp.brand === b ? "on" : ""} href={q({ brand: sp.brand === b ? undefined : b })}>{b}<small>{all.filter((p) => (p.brands || []).includes(b)).length}</small></Link>)}</div></details>}
            <details><summary>Main Category</summary><div className="opts">
              {categories.map((x) => <Link key={x.id} className={x.id === c.id ? "on" : ""} href={`/${x.id}`}>{x.name}</Link>)}</div></details>
            <details open={!!sp.unit}><summary>Sold Per</summary><div className="opts">
              {units.map((u) => <Link key={u} className={sp.unit === u ? "on" : ""} href={q({ unit: sp.unit === u ? undefined : u })}>{u === "m" ? "metre" : u}<small>{all.filter((p) => p.unit === u).length}</small></Link>)}</div></details>
            <details><summary>Price</summary><div className="opts"><p className="note" style={{ margin: 0 }}>Prices include GST. Business accounts may see their own, lower prices: <Link href="/login">log in</Link> or <Link href="/signup">register</Link>.</p></div></details>
            <details><summary>Can&#8217;t find it?</summary><div className="opts"><p className="note" style={{ margin: 0 }}>We source to your specification. <Link href="/quote">Send your list or BOQ</Link>.</p></div></details>
          </aside>
          <section className="results" aria-label="Products">
            <div className="rbar"><p>Showing {items.length}/{all.length} Products{sub ? ` in ${sub.name}` : ` in ${c.name}`}</p>
              <form method="get">{sub && <input type="hidden" name="sub" value={sub.id} />}{sp.unit && <input type="hidden" name="unit" value={sp.unit} />}{sp.brand && <input type="hidden" name="brand" value={sp.brand} />}{list && <input type="hidden" name="view" value="list" />}
                <label htmlFor="sort">Sort by</label>
                <SortSelect value={sort} options={Object.entries(SORTS).map(([k, [l]]) => [k, l])} />
                <noscript><button className="btn" type="submit">Go</button></noscript>
              </form>
              <div className="views"><Link className={list ? "" : "on"} href={q({ view: undefined })} aria-label="Grid view">{I.grid}</Link><Link className={list ? "on" : ""} href={q({ view: "list" })} aria-label="List view">{I.rows}</Link></div>
            </div>
            <PriceProvider cards={items.map((p) => p.id)} initialLo={pp.initialLo}>
              <div className={list ? "pgrid list" : "pgrid"}>{items.map((p) => <ProductCard key={p.id} p={p} sub={subs.find((s) => s.id === p.subcategory_id)?.name || ""} cat={c.name} />)}</div>
            </PriceProvider>
            {!items.length && <p>No products match. <Link href={`/${c.id}`}>Clear filters</Link>.</p>}
            <p className="note">Products are listed by type. We quote the make and model that suit your need, or the one your specification names.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
