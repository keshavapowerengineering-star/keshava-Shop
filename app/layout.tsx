import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SELLER, siteUrl, siteEmail } from "@/lib/config";
import { CategoriesMenu, HeaderIcons, LoginButton } from "@/components/chrome";
import { I } from "@/components/icons";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Keshava Industrial Supplies | Switchgear, cables, lighting, motors in Odisha", template: "%s | Keshava Industrial Supplies" },
  description: "Industrial supplies for plants in Odisha: switchgear, cables, LED and flameproof lighting, motors, pumps, bearings, fire-fighting and safety items. GST invoice and delivery to site.",
  icons: { icon: "/assets/favicon.png", apple: "/assets/apple-touch-icon.png" },
  openGraph: { type: "website", images: [{ url: `${SELLER.mainSite}/assets/og.jpg`, width: 1200, height: 630 }] },
};
export const viewport: Viewport = { themeColor: "#ffffff" };
const M = SELLER.mainSite;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let cats: { id: string; name: string; subs: { id: string; name: string }[] }[] = [];
  try {
    const { categories, subcategories, products } = await getCatalog();
    const used = new Set(products.map((p) => p.subcategory_id));
    cats = categories.map((c) => ({ id: c.id, name: c.name, subs: subcategories.filter((s) => s.category_id === c.id && used.has(s.id)).map((s) => ({ id: s.id, name: s.name })) }));
  } catch { /* render the chrome anyway */ }
  const email = siteEmail();
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="stylesheet" href="/css/store.css" />
        <link rel="stylesheet" href="/css/app.css" />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="hdr">
          <div className="wrap hdr-1">
            <Link className="logo" href="/" aria-label="Keshava Industrial Supplies — home"><img src="/assets/logo-mark.png" alt="" width={46} height={46} /><span><b>Keshava</b><small>Industrial Supplies</small></span></Link>
            <nav className="toplinks" aria-label="Site"><Link href="/">Home</Link><a href={M + "/contact.html"}>Find us</a><a href={M + "/"}>Corporate Website</a></nav>
            <LoginButton />
          </div>
          <div className="wrap hdr-2" style={{ position: "relative" }}>
            <CategoriesMenu cats={cats} />
            <form className="search" action="/search" method="get" role="search">
              <label className="vh" htmlFor="q">Search products</label>
              <input id="q" name="q" type="search" placeholder="Enter product name or code" autoComplete="off" />
              <button type="submit" aria-label="Search">{I.search}</button>
            </form>
            <HeaderIcons />
          </div>
        </header>
        {children}
        <footer className="ftr">
          <div className="g">
            <div className="about"><Link className="logo" href="/"><img src="/assets/logo-mark.png" alt="" width={46} height={46} /><span><b>Keshava</b><small>Industrial Supplies</small></span></Link>
              <p style={{ marginTop: 14 }}>The supply arm of {SELLER.name}. We source to your specification, deliver to site with a GST invoice, and can install what we supply.</p></div>
            <div><h4>Categories</h4>{cats.map((c) => <Link key={c.id} href={`/${c.id}`}>{c.name}</Link>)}</div>
            <div><h4>Your account</h4><Link href="/login">Login / Register</Link><Link href="/account/orders">Track order</Link><Link href="/account/orders">Invoices</Link><Link href="/quote">Quick order / upload BOQ</Link><Link href="/terms">Terms of sale</Link><a href={M + "/privacy.html"}>Privacy</a></div>
            <div><h4>Contact</h4><a href={`tel:${SELLER.tel}`}>{SELLER.phone}</a>{email && <a href={`mailto:${email}`}>{email}</a>}<a href={SELLER.whatsapp}>WhatsApp</a><span className="ftr-addr">{SELLER.address}, {SELLER.city} {SELLER.pincode}, {SELLER.stateName}</span></div>
          </div>
          <div className="fb"><span>© {new Date().getFullYear()} {SELLER.name} · GSTIN {SELLER.gstin}</span><a href={M + "/"}>keshavapower.in</a></div>
        </footer>
        <Link className="enq" href="/quote">Enquire Now</Link>
        <a className="wa-float" href={`${SELLER.whatsapp}?text=${encodeURIComponent("Hi Keshava, I need a quote.")}`} aria-label="Chat on WhatsApp"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.7c-2 0-4-.5-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7zm5.9-8c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.8.8a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.2-.3-.3-.6-.4z" /></svg></a>
      </body>
    </html>
  );
}
