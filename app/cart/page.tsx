import Link from "next/link";
import type { Metadata } from "next";
import { requireBuyer, getMe } from "@/lib/auth";
import { GuestCartView } from "@/components/guest-cart-view";
import { adminClient } from "@/lib/supabase/server";
import { priceFor, pricesFor } from "@/lib/pricing";
import { cfConfigured, cfEnv } from "@/lib/cashfree";
import { imageUrl } from "@/lib/images";
import { brandImage } from "@/lib/brand-images";
import { itemId } from "@/lib/item-id";
import { CartView, type CartLine } from "@/components/cart-view";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ reordered?: string; skipped?: string }> };

export default async function Cart({ searchParams }: Props) {
  // Visitors (not logged in, or no company yet) get the cart kept in their browser; checkout asks them to log in.
  const who = await getMe().catch(() => null);
  if (!who || !who.company) return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><b>Cart</b></nav>
      <div className="wrap cart-page">
        <header className="cart-title"><h1>Your cart</h1><p>{who ? "Add your company to order with a GST invoice." : <>Shopping as a visitor · <Link href="/login?next=%2Fcart">Log in</Link> to check out</>}</p></header>
        <GuestCartView state={who ? "nocompany" : "anon"} />
      </div>
    </main>
  );
  const me = await requireBuyer("/cart");
  const sp = await searchParams;
  const db = adminClient();
  const [{ data: cart }, { data: addrs }] = await Promise.all([
    db.from("cart_items").select("product_id,option,brand,qty,products(name,unit,gst_rate,active,icon_svg,image_path,category_id)").eq("user_id", me.userId).order("created_at"),
    db.from("company_addresses").select("id,label,address,city,pincode,state_code").eq("company_id", me.company.id).order("created_at"),
  ]);
  const prices = await pricesFor(me.company, (cart || []).map((c) => c.product_id));
  const lines: CartLine[] = (cart || []).map((c) => {
    const p = c.products as unknown as { name: string; unit: string; gst_rate: number; active: boolean; icon_svg: string; image_path: string | null; category_id: string } | null;
    const photo = imageUrl(p?.image_path), b = brandImage(c.brand);
    return {
      key: `${c.product_id}|${c.option}|${c.brand}`, pid: c.product_id, name: p?.name || c.product_id, option: c.option, brand: c.brand,
      unit: p?.unit || "nos", qty: Number(c.qty), gst: Number(p?.gst_rate ?? 18),
      rate: p?.active ? priceFor(prices, c.product_id, c.option, c.brand) : null,
      kid: itemId(c.product_id, c.option, c.brand, p?.category_id || ""),
      pic: photo ? { src: photo } : b ? { src: b.src, logo: b.logo } : null, icon: p?.icon_svg || "",
    };
  });
  const reordered = sp.reordered ? `${sp.reordered} item(s) added back to your cart at today’s prices.${Number(sp.skipped) > 0 ? ` ${sp.skipped} item(s) have no current price; add them to your quote list from the product page.` : ""}` : undefined;
  return (
    <main id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><b>Cart</b></nav>
      <div className="wrap cart-page">
        <header className="cart-title"><h1>Your cart</h1><p>Ordering for <b>{me.company.name}</b>{me.company.gstin ? <> · GSTIN {me.company.gstin}</> : null}{me.company.status !== "approved" ? <> · <span className="dim">list prices until your account is approved</span></> : null}</p></header>
        <CartView lines={lines} addrs={addrs || []} credit={me.company.credit_allowed ? me.company.credit_days : null}
          sandbox={cfEnv() === "sandbox"} online={cfConfigured()} needPhone={(me.profile.phone || "").replace(/\D/g, "").length < 10} reordered={reordered} />
      </div>
    </main>
  );
}
