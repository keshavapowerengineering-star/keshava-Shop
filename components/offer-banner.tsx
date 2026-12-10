import Link from "next/link";
import { offerImage, showDate, type Offer } from "@/lib/offers";

/** One offer as a banner: badge, title, line, button, optional picture, and its end date. */
export function OfferBanner({ o, big }: { o: Offer; big?: boolean }) {
  const img = offerImage(o);
  return (
    <Link href={o.link || "/offers"} className={`ofr ofr-${o.theme}${big ? " big" : ""}${img ? " has-img" : ""}`}>
      <span className="ofr-text">
        {o.badge && <span className="ofr-badge">{o.badge}</span>}
        <b className="ofr-title">{o.title}</b>
        {o.subtitle && <span className="ofr-sub">{o.subtitle}</span>}
        <span className="ofr-cta">{o.cta || "Shop now"} →</span>
        {o.ends_on && <small className="ofr-till">Offer till {showDate(o.ends_on)}</small>}
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img && <img className="ofr-img" src={img} alt="" loading={big ? "eager" : "lazy"} />}
    </Link>
  );
}
