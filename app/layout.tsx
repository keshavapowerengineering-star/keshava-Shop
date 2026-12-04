import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SELLER, siteUrl, siteEmail } from "@/lib/config";
import { HeaderButtons, ShopBarRight } from "@/components/chrome";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Keshava Industrial Supplies | Switchgear, cables, lighting, motors in Odisha", template: "%s | Keshava Industrial Supplies" },
  description: "Industrial supplies for plants in Odisha: switchgear, cables, LED and flameproof lighting, motors, pumps, bearings, fire-fighting and safety items. GST invoice and delivery to site.",
  icons: { icon: "/assets/favicon.png", apple: "/assets/apple-touch-icon.png" },
  openGraph: { type: "website", images: [{ url: `${SELLER.mainSite}/assets/og.jpg`, width: 1200, height: 630 }] },
};
export const viewport: Viewport = { themeColor: "#070A14", colorScheme: "dark light" };

const THEME_JS = `(function(){var t;try{t=localStorage.getItem('kp-theme')}catch(e){}if(t!=='light'&&t!=='dark')t=window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-theme',t)})()`;
const M = SELLER.mainSite;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let cats: { id: string; name: string }[] = [];
  try { cats = (await getCatalog()).categories; } catch { /* database not reachable: render the chrome anyway */ }
  const email = siteEmail();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_JS }} />
        <link rel="preload" href="/assets/fonts/space-grotesk-latin-600-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="stylesheet" href="/css/site.css" />
        <link rel="stylesheet" href="/css/app.css" />
      </head>
      <body className="inner shop">
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><linearGradient id="gCyl" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#2B3F88" /><stop offset=".42" stopColor="#16244F" /><stop offset="1" stopColor="#070C1E" /></linearGradient><linearGradient id="gTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2C4190" /><stop offset="1" stopColor="#16244F" /></linearGradient></defs></svg>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="hdr">
          <a className="brand" href={M + "/"} aria-label={`${SELLER.name} — home`}><span className="ring"><img src="/assets/logo-mark.png" alt="" width={40} height={40} /></span><span className="wm">Keshava<span>Power &amp; Engineering</span></span></a>
          <nav className="nav" id="nav" aria-label="Primary">
            <a href={M + "/"}>Home</a><a href={M + "/services.html"}>Services</a><a href={M + "/projects.html"}>Projects</a>
            <Link href="/" className="cur">Supplies</Link><a href={M + "/about.html"}>About</a><a href={M + "/contact.html"}>Contact</a>
            <Link className="go" href="/quote">Get a quote</Link>
          </nav>
          <HeaderButtons />
        </header>
        <div className="shopbar">
          <div className="sb-in">
            <Link className="sb-home" href="/">Supplies</Link>
            <form className="sb-s" action="/search" method="get" role="search">
              <label className="vh" htmlFor="sbq">Search products</label>
              <input id="sbq" name="q" type="search" placeholder="Search: MCCB, 4C cable, high-bay, bearing…" autoComplete="off" />
              <button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg></button>
            </form>
            <ShopBarRight />
          </div>
          <nav className="sb-cats" aria-label="Product categories">
            {cats.map((c) => <Link key={c.id} href={`/${c.id}`}>{c.name.split(" &")[0].split(",")[0]}</Link>)}
          </nav>
        </div>
        {children}
        <footer className="ftr">
          <div className="g">
            <div className="about"><img src="/assets/logo-full.png" alt={SELLER.name} width={200} height={112} style={{ width: 200, height: "auto", marginBottom: 12 }} /><p>Keshava Industrial Supplies is the supply arm of {SELLER.name}. We source to your specification and can install what we supply.</p></div>
            <div><h4>Shop</h4>{cats.map((c) => <Link key={c.id} href={`/${c.id}`}>{c.name}</Link>)}<Link href="/quote">Request a quote</Link></div>
            <div><h4>Your account</h4><Link href="/account">Account</Link><Link href="/account/orders">Orders &amp; invoices</Link><Link href="/account/quotes">Quotes</Link><Link href="/signup">Open a business account</Link><Link href="/terms">Terms of sale</Link><a href={M + "/privacy.html"}>Privacy</a></div>
            <div><h4>Contact</h4><a href={`tel:${SELLER.tel}`}>{SELLER.phone}</a>{email && <a href={`mailto:${email}`}>{email}</a>}<a href={SELLER.whatsapp}>WhatsApp</a><span className="ftr-addr">{SELLER.address}, {SELLER.city} {SELLER.pincode}, {SELLER.stateName}</span></div>
          </div>
          <div className="fb"><span>© {new Date().getFullYear()} {SELLER.name} · GSTIN {SELLER.gstin}</span><a href={M + "/"}>keshavapower.in</a></div>
        </footer>
        <nav className="mbar" aria-label="Quick contact"><a href={`tel:${SELLER.tel}`}>Call</a><a href={SELLER.whatsapp} className="w">WhatsApp</a><Link href="/quote" className="q">Get a quote</Link></nav>
      </body>
    </html>
  );
}
