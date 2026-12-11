import Link from "next/link";
import type { Product } from "@/lib/types";
import { CardAction, PriceTag } from "./prices";
import { imageUrl } from "@/lib/images";
import { brandImage } from "@/lib/brand-images";

export function Icon({ svg, className = "pic" }: { svg: string; className?: string }) {
  return <svg className={className} viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Product code shown like a SKU, e.g. KIS-MCCB */
export const sku = (id: string) => "KIS-" + id.toUpperCase();

/** The product's photo if it has one, else the image of its (first) brand if there is one, else its line drawing. */
export function ProductPic({ p, className = "pic", eager, brand }: { p: Pick<Product, "name" | "icon_svg" | "image_path"> & { brands?: string[] }; className?: string; eager?: boolean; brand?: string }) {
  const src = imageUrl(p.image_path);
  const b = src ? undefined : brandImage(brand ?? p.brands?.[0]);
  // eslint-disable-next-line @next/next/no-img-element
  if (src || b) return <img className={className + " photo" + (b ? " brandpic" + (b.logo ? " brandlogo" : "") : "")} src={src || b!.src} alt={src ? p.name : `${p.name}: ${b!.alt}`} loading={eager ? "eager" : "lazy"} decoding="async" />;
  return <Icon svg={p.icon_svg} className={className} />;
}

export function ProductCard({ p, sub, cat, href = `/p/${p.id}` }: { p: Product; sub: string; cat: string; href?: string }) {
  const key = p.specs[0];
  return (
    <article className="pc">
      <Link className="pc-pic" href={href} tabIndex={-1} aria-hidden="true"><ProductPic p={p} /></Link>
      <div className="pc-b">
        <span className="lab">{p.brands?.length ? p.brands.join(" · ") : sub}</span>
        <h3><Link href={href}>{p.name}</Link></h3>
        <p className="sku">Code: {sku(p.id)}</p>
        {key && <p className="pc-k"><b>{key[0]}:</b> {key[1]}</p>}
        <PriceTag id={p.id} unit={p.unit} gst={Number(p.gst_rate)} options={p.options} brands={p.brands || []} />
      </div>
      <div className="pc-f"><CardAction id={p.id} name={p.name} cat={cat} unit={p.unit} options={p.options} brands={p.brands || []} gst={Number(p.gst_rate)} catId={p.category_id} photo={imageUrl(p.image_path)} icon={p.icon_svg} /></div>
    </article>
  );
}
