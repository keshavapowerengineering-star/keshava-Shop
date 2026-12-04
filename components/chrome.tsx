"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadQuote } from "@/lib/quote-list";

type MeInfo = { user: { name: string } | null; company: { name: string; status: string } | null; staff: boolean; cart: number };

export function HeaderButtons() {
  const [open, setOpen] = useState(false);
  const [light, setLight] = useState(false);
  useEffect(() => { setLight(document.documentElement.getAttribute("data-theme") === "light"); }, []);
  useEffect(() => { document.getElementById("nav")?.classList.toggle("open", open); document.body.classList.toggle("nav-open", open); }, [open]);
  const toggleTheme = () => {
    const t = light ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("kp-theme", t); } catch { /* ignore */ }
    setLight(!light);
  };
  return (
    <>
      <button className="burger" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>MENU</button>
      <button className="theme-tg" type="button" aria-label={light ? "Switch to dark mode" : "Switch to light mode"} title="Switch theme" onClick={toggleTheme}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><g className="sun"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></g><path className="moon" d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8z" /></svg>
      </button>
    </>
  );
}

/** Quote-list count, account and cart links in the shop bar. */
export function ShopBarRight() {
  const [q, setQ] = useState(0);
  const [me, setMe] = useState<MeInfo | null>(null);
  useEffect(() => {
    const sync = () => setQ(loadQuote().length);
    sync();
    window.addEventListener("kp-rfq", sync); window.addEventListener("storage", sync);
    const loadMe = () => fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).then(setMe).catch(() => setMe(null));
    loadMe();
    window.addEventListener("kp-cart", loadMe);
    return () => { window.removeEventListener("kp-rfq", sync); window.removeEventListener("storage", sync); window.removeEventListener("kp-cart", loadMe); };
  }, []);
  return (
    <div className="sb-right">
      <Link className="sb-q" href="/quote">Quote list <b className="qn">{q}</b></Link>
      {me?.user && me.company?.status === "approved" && <Link className="sb-q" href="/cart">Cart <b>{me.cart}</b></Link>}
      {me?.staff && <Link className="sb-q" href="/admin">Admin</Link>}
      {me === null ? null : me.user
        ? <Link className="sb-q acc" href="/account" title={me.company?.name || ""}>Account</Link>
        : <Link className="sb-q acc" href="/login">Log in</Link>}
    </div>
  );
}
