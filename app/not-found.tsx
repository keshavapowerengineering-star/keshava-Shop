import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="narrow"><section className="sec"><div className="sec-head"><span className="lab">404</span><h1>Page not found</h1><p>The product or page you were looking for has moved or never existed.</p></div><p><Link className="btn solid" href="/">Back to supplies</Link> <Link className="btn" href="/search">Search</Link></p></section></main>;
}
