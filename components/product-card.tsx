import Link from "next/link";
import type { Product } from "@/lib/types";
import { AddToQuote, PriceTag } from "./prices";

export function Icon({ svg, className = "pic" }: { svg: string; className?: string }) {
  return <svg className={className} viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function ProductCard({ p, sub, cat }: { p: Product; sub: string; cat: string }) {
  const key = p.specs[0];
  return (
    <article className="pc">
      <Link className="pc-pic" href={`/p/${p.id}`} tabIndex={-1} aria-hidden="true"><Icon svg={p.icon_svg} /></Link>
      <div className="pc-b">
        <span className="lab">{sub}</span>
        <h3><Link href={`/p/${p.id}`}>{p.name}</Link></h3>
        <p>{p.short}</p>
        {key && <p className="pc-k"><b>{key[0]}:</b> {key[1]}</p>}
        <PriceTag id={p.id} />
      </div>
      <div className="pc-f"><Link className="pc-v" href={`/p/${p.id}`}>Details →</Link><AddToQuote name={p.name} cat={cat} unit={p.unit} id={p.id} /></div>
    </article>
  );
}
