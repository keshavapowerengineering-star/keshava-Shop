import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { PriceMatrix } from "@/components/price-matrix";
import { ImportPrices } from "@/components/import-prices";
import { savePrices, copyPrices } from "@/app/actions/admin";
import { gridData } from "@/lib/admin-prices";
import { LinePicker } from "@/components/line-picker";

export default async function Prices({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ show?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { id } = await params;
  const show = (await searchParams).show?.slice(0, 61);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminClient();
  const [{ data: c }, { prods, cats, rows: prices, lines }, { data: others }, { data: v }] = await Promise.all([
    db.from("companies").select("id,name,status").eq("id", id).maybeSingle(),
    gridData(id, show),
    db.from("companies").select("id,name").neq("id", id).order("name"),
    db.from("customer_prices").select("valid_until").eq("company_id", id).not("valid_until", "is", null).limit(1),
  ]);
  if (!c) notFound();
  const valid = v?.[0]?.valid_until || "";
  return (
    <section className="sec">
      <nav className="crumbs flat"><Link href="/admin/companies">Companies</Link><span>/</span><Link href={`/admin/companies/${c.id}`}>{c.name}</Link><span>/</span><b>Prices</b></nav>
      <div className="sec-head"><h1>Account prices: {c.name}</h1><p>Prices per unit, <b>before GST</b>, that replace the <Link href="/admin/prices">list price</Link> for this company. Leave a box empty to use the list price (or “price on request” if there is none).{c.status !== "approved" && " The customer sees these only once the company is approved."}</p></div>
      <ActionForm action={copyPrices} className="scope tight inline-form"><input type="hidden" name="company_id" value={c.id} />
        <div className="field"><label htmlFor="fc">Copy prices from</label><select id="fc" name="from_company" defaultValue=""><option value="">(choose)</option><option value="list">List prices</option>{others?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
        <div className="field"><label htmlFor="ad">Adjust by %</label><input id="ad" name="adjust_pct" type="number" step="0.1" defaultValue="0" /></div>
        <Submit className="btn" confirm="Copy prices? Existing prices for the same items are overwritten.">Copy</Submit></ActionForm>
      <ImportPrices companyId={c.id} />
      <LinePicker base={`/admin/companies/${c.id}/prices`} lines={lines} show={show} />
      <ActionForm action={savePrices} className="prices-form"><input type="hidden" name="company_id" value={c.id} />
        <div className="field" style={{ maxWidth: 260 }}><label htmlFor="vu">Prices valid until (optional)</label><input id="vu" name="valid_until" type="date" defaultValue={valid} /></div>
        <PriceMatrix cats={cats} prods={prods} rows={prices} />
        <div className="sticky-save"><Submit>Save price list</Submit></div>
      </ActionForm>
    </section>
  );
}
