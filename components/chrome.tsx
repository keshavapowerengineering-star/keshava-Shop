"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { loadQuote } from "@/lib/quote-list";
import { guestCount, mergeGuestCart } from "@/lib/guest-cart";
import { I } from "./icons";

type MeInfo = { user: { name: string } | null; company: { name: string; status: string } | null; staff: boolean; cart: number };

let mergedOnce = false;   // the browser cart is moved into the account once per page load

function useMe() {
  const [me, setMe] = useState<MeInfo | null>(null);
  const [q, setQ] = useState(0);
  const [g, setG] = useState(0);
  useEffect(() => {
    const sync = () => { setQ(loadQuote().length); setG(guestCount()); };
    const loadMe = () => fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).then(async (m: MeInfo) => {
      setMe(m); setG(guestCount());
      // Just logged in with a company: move what was put in the cart before logging in into the account's cart
      if (!mergedOnce && m.user && m.company && m.company.status !== "suspended" && guestCount() > 0) {
        mergedOnce = true;
        if (await mergeGuestCart() > 0 && window.location.pathname === "/cart") window.location.reload();
      }
    }).catch(() => setMe({ user: null, company: null, staff: false, cart: 0 }));
    sync(); loadMe();
    window.addEventListener("kp-rfq", sync); window.addEventListener("storage", sync); window.addEventListener("kp-cart", loadMe); window.addEventListener("kp-cart", sync);
    return () => { window.removeEventListener("kp-rfq", sync); window.removeEventListener("storage", sync); window.removeEventListener("kp-cart", loadMe); window.removeEventListener("kp-cart", sync); };
  }, []);
  return { me, q, g };
}

/** "Login / Register" button (or "My account") at the right of the first header row. */
export function LoginButton() {
  const { me } = useMe();
  if (me?.user) return <Link className="login-btn" href="/account">My Account</Link>;
  return <Link className="login-btn" href="/login">Login / Register</Link>;
}

/** Categories drop-down: categories on the left; on a wide screen, the one pointed at shows its sub-categories. */
export function CategoriesMenu({ cats }: { cats: { id: string; name: string; subs: { id: string; name: string }[] }[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(cats[0]?.id || "");
  const cur = cats.find((c) => c.id === active);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("click", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <div ref={ref}>
      <button type="button" className="cat-btn" aria-expanded={open} aria-controls="catmenu" onClick={() => setOpen(!open)}>{I.menu}<span>Categories</span></button>
      <nav id="catmenu" className="catmenu" hidden={!open} aria-label="Product categories">
        <div className="cm-cats">
          {cats.map((c) => <Link key={c.id} href={`/${c.id}`} className={c.id === active ? "on" : ""} onMouseEnter={() => setActive(c.id)} onFocus={() => setActive(c.id)} onClick={() => setOpen(false)}>{c.name}{I.chev}</Link>)}
          <Link className="more" href="/#categories" onClick={() => setOpen(false)}>View all categories</Link>
        </div>
        {cur && <div className="cm-subs" aria-label={`${cur.name}: sub-categories`}>
          <Link className="cm-all" href={`/${cur.id}`} onClick={() => setOpen(false)}>All {cur.name} →</Link>
          {cur.subs.map((s) => <Link key={s.id} href={`/${cur.id}?sub=${s.id}`} onClick={() => setOpen(false)}>{s.name}</Link>)}
        </div>}
      </nav>
    </div>
  );
}

/** Track Order · Quick Order (the quote list) · Cart. Cart asks visitors to log in; the cart is for approved business accounts. */
export function HeaderIcons() {
  const { me, q, g } = useMe();
  const buyer = !!me?.user && !!me.company && me.company.status !== "suspended";
  const n = buyer ? me!.cart : g;
  return (
    <div className="hicons">
      <Link className="hicon" href="/account/orders">{I.track}<span className="l">Track Order</span></Link>
      <Link className="hicon" href="/quote">{I.bolt}<span className="l">Quick Order</span>{q > 0 && <b className="cnt">{q}</b>}</Link>
      <Link className="hicon" href="/cart">{I.cart}<span className="l">Cart</span>{n > 0 && <b className="cnt">{n}</b>}</Link>
      {me?.staff && <Link className="hicon" href="/admin">{I.list}<span className="l">Admin</span></Link>}
    </div>
  );
}
