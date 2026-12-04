import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await getMe().catch(() => null);
  if (!me) return NextResponse.json({ user: null, company: null, staff: false, cart: 0 }, { headers: { "cache-control": "no-store" } });
  const { count } = await adminClient().from("cart_items").select("id", { count: "exact", head: true }).eq("user_id", me.userId);
  return NextResponse.json({
    user: { name: me.profile.full_name || me.email },
    company: me.company ? { name: me.company.name, status: me.company.status } : null,
    staff: me.profile.is_staff, cart: count || 0,
  }, { headers: { "cache-control": "no-store" } });
}
