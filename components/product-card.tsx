import Link from "next/link";
import type { Product } from "@/lib/types";
import { CardAction, PriceTag } from "./prices";

export function Icon({ svg, className = "pic" }: { svg: string; className?: string }) {
  return <svg className={className} viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Product code shown like a SKU, e.g. KIS-MCCB */
export const sku = (id: string) => "KIS-" + id.toUpperCase();

export function ProductCard({ p, sub, cat, href = `/p/${p.id}` }: { p: Product; sub: string; cat: string; href?: string }) {
  const key = p.specs[0];
  return (
    <article className="pc">
      <Link className="pc-pic" href={href} tabIndex={-1} aria-hidden="true"><Icon svg={p.icon_svg} /></Link>
      <div className="pc-b">
        <span className="lab">{p.brands?.length ? p.brands.join(" · ") : sub}</span>
        <h3><Link href={href}>{p.name}</Link></h3>
        <p className="sku">Code: {sku(p.id)}</p>
        {key && <p className="pc-k"><b>{key[0]}:</b> {key[1]}</p>}
        <PriceTag id={p.id} unit={p.unit} gst={Number(p.gst_rate)} options={p.options} brands={p.brands || []} />
      </div>
      <div className="pc-f"><CardAction id={p.id} name={p.name} cat={cat} unit={p.unit} options={p.options} brands={p.brands || []} /></div>
    </article>
  );
}
