import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { adminClient } from "@/lib/supabase/server";

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { q = "" } = await searchParams;
  const db = adminClient();
  const [{ data: prods }, { data: cats }] = await Promise.all([
    db.from("products").select("id,name,category_id,subcategory_id,unit,hsn,gst_rate,active,popular,options,brands,image_path").order("category_id").order("sort"),
    db.from("categories").select("id,name").order("sort"),
  ]);
  const ql = q.toLowerCase();
  const list = (prods || []).filter((p) => !ql || p.name.toLowerCase().includes(ql) || p.id.includes(ql));
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Catalogue</span><h1>Products ({prods?.length})</h1><p>HSN codes were pre-filled as suggestions. Please have your CA confirm them before issuing invoices. {(prods || []).filter((p) => p.image_path).length} of {prods?.length} products have a photo; add one on the product, or many at once with <code>npm run load:images</code>.</p></div>
      <div className="hero-cta"><Link className="btn solid" href="/admin/products/new">Add a product</Link>
        <form className="inline" method="get"><input name="q" defaultValue={q} placeholder="Filter by name or code" /><button className="btn" type="submit">Filter</button></form></div>
      {cats?.map((c) => { const rows = list.filter((p) => p.category_id === c.id); if (!rows.length) return null; return (
        <div key={c.id}><h2>{c.name}</h2><table className="tbl"><thead><tr><th>Product</th><th>Code</th><th>Unit</th><th>HSN</th><th>GST</th><th>Sizes</th><th>Brands</th><th>Photo</th><th>Shown</th></tr></thead><tbody>
          {rows.map((p) => <tr key={p.id} className={p.active ? "" : "off"}><td><Link href={`/admin/products/${p.id}`}>{p.name}</Link>{p.popular && <small className="dim"> · popular</small>}</td><td><code>{p.id}</code></td><td>{p.unit}</td><td>{p.hsn || <span className="err">missing</span>}</td><td>{Number(p.gst_rate)}%</td><td>{(p.options as string[]).length}</td><td>{(p.brands as string[]).join(", ") || "—"}</td><td>{p.image_path ? "Yes" : <span className="dim">—</span>}</td><td>{p.active ? "Yes" : "Hidden"}</td></tr>)}
        </tbody></table></div>); })}
    </section>
  );
}
