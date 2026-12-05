import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { Icon, ProductPic } from "@/components/product-card";
import { saveProduct } from "@/app/actions/admin";

const GST = [0, 0.25, 3, 5, 12, 18, 28, 40];

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { id } = await params; const { saved } = await searchParams;
  const db = adminClient();
  const isNew = id === "new";
  const [{ data: p }, { data: subs }, { data: cats }, { data: all }] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : db.from("products").select("*").eq("id", id).maybeSingle(),
    db.from("subcategories").select("id,name,category_id").order("sort"),
    db.from("categories").select("id,name").order("sort"),
    db.from("products").select("id,name").order("name"),
  ]);
  if (!isNew && !p) notFound();
  const specs = ((p?.specs as [string, string][]) || []).map(([k, v]) => `${k}: ${v}`).join("\n");
  return (
    <section className="sec narrow-inner">
      <nav className="crumbs flat"><Link href="/admin/products">Products</Link><span>/</span><b>{isNew ? "New" : p!.name}</b></nav>
      <div className="sec-head"><h1>{isNew ? "Add a product" : p!.name}</h1>{!isNew && <p><Link href={`/p/${p!.id}`} target="_blank">View in shop ↗</Link></p>}</div>
      {saved && <p className="notice okm">Saved.</p>}
      <ActionForm action={saveProduct} className="scope">
        <input type="hidden" name="is_new" value={isNew ? "1" : "0"} /><input type="hidden" name="orig_id" value={p?.id || ""} />
        <div className="row2"><div className="field"><label htmlFor="id">Code (used in the web address /p/…)</label><input id="id" name="id" defaultValue={p?.id} readOnly={!isNew} required pattern="[a-z0-9][a-z0-9-]{1,60}" /></div>
          <div className="field"><label htmlFor="sub">Sub-category</label><select id="sub" name="subcategory_id" defaultValue={p?.subcategory_id}>{cats?.map((c) => <optgroup key={c.id} label={c.name}>{subs?.filter((s) => s.category_id === c.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}</select></div></div>
        <div className="field"><label htmlFor="nm">Name</label><input id="nm" name="name" defaultValue={p?.name} required /></div>
        <div className="field"><label htmlFor="sh">One-line description</label><input id="sh" name="short" defaultValue={p?.short} /></div>
        <div className="field"><label htmlFor="sp">Specifications, one per line as “Label: value”</label><textarea id="sp" name="specs" rows={6} defaultValue={specs} /></div>
        <div className="field"><label htmlFor="op">Ratings / sizes a buyer can choose, one per line (prices can be set per size). For lines loaded from a brand price list these are catalogue numbers; their descriptions come from the price list.</label><textarea id="op" name="options" rows={(p?.options as string[] | undefined)?.length && (p?.options as string[]).length > 40 ? 12 : 5} defaultValue={((p?.options as string[]) || []).join("\n")} /></div>
        <div className="field"><label htmlFor="br">Brands you supply for this product, one per line (text only, no logos)</label><textarea id="br" name="brands" rows={3} defaultValue={((p?.brands as string[]) || []).join("\n")} /></div>
        <div className="row2"><div className="field"><label htmlFor="un">Unit</label><input id="un" name="unit" defaultValue={p?.unit || "nos"} list="units" /><datalist id="units">{["nos", "m", "set", "coil", "pair", "pkt", "bag", "job", "kg", "lot"].map((u) => <option key={u} value={u} />)}</datalist></div>
          <div className="field"><label htmlFor="so">Order in list</label><input id="so" name="sort" type="number" defaultValue={p?.sort ?? 0} /></div></div>
        <div className="row2"><div className="field"><label htmlFor="hs">HSN / SAC (4, 6 or 8 digits)</label><input id="hs" name="hsn" defaultValue={p?.hsn} inputMode="numeric" /></div>
          <div className="field"><label htmlFor="gs">GST rate</label><select id="gs" name="gst_rate" defaultValue={String(Number(p?.gst_rate ?? 18))}>{GST.map((g) => <option key={g} value={g}>{g}%</option>)}</select></div></div>
        <fieldset className="photo-fs"><legend>Photo</legend>
          {p?.image_path ? <div className="row-photo"><span className="mini-ic"><ProductPic p={p as { name: string; icon_svg: string; image_path: string }} /></span>
            <label className="chk"><input type="checkbox" name="photo_remove" /> Remove this photo (the line drawing shows instead)</label></div>
            : <p className="dim" style={{ margin: "0 0 8px" }}>No photo yet: the shop shows the line drawing.</p>}
          <div className="field"><label htmlFor="ph">{p?.image_path ? "Replace with" : "Upload"} a photo (JPG, PNG or WebP, up to 2 MB; square, white background works best)</label><input id="ph" name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></div>
          <div className="field"><label htmlFor="pc">Photo credit shown under the photo</label><input id="pc" name="image_credit" defaultValue={p?.image_credit || ""} placeholder="e.g. Photo: Siemens" maxLength={120} /></div>
          <label className="chk"><input type="checkbox" name="photo_rights" /> We took this photo, or the brand has allowed us to use it (needed for a new photo)</label>
        </fieldset>
        <div className="field"><label htmlFor="ic">Line drawing (shown when there is no photo): {p?.icon_svg ? <span className="mini-ic"><Icon svg={p.icon_svg} /></span> : "none yet"} — use the same line drawing as…</label>
          <select id="ic" name="icon_from" defaultValue=""><option value="">{isNew ? "(choose a similar product)" : "(keep current picture)"}</option>{all?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        <div className="field chk"><label><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Shown in the shop</label><label><input type="checkbox" name="popular" defaultChecked={p?.popular ?? false} /> Show under “Popular products”</label></div>
        <Submit>Save product</Submit>
        <p className="note">Prices are set on <a href="/admin/prices">List prices</a> and per customer. Show brand names as text only; use a maker&#8217;s logo only with their written permission.</p>
      </ActionForm>
    </section>
  );
}
