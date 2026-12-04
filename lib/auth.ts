import "server-only";
import { redirect } from "next/navigation";
import { userClient, adminClient } from "./supabase/server";
import type { Company, Profile } from "./types";

export type Me = { userId: string; email: string; profile: Profile; company: Company | null };

/** The signed-in user with profile and company, or null. Verified with Supabase Auth (getUser). */
export async function getMe(): Promise<Me | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const sb = await userClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const db = adminClient();
  let { data: profile } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) {
    // Profile row is made by a trigger on sign-up; recreate it if it is ever missing.
    const ins = await db.from("profiles").upsert({ id: user.id, email: user.email }).select("*").single();
    profile = ins.data;
  }
  let company: Company | null = null;
  if (profile?.company_id) {
    const { data } = await db.from("companies").select("*").eq("id", profile.company_id).maybeSingle();
    company = data;
  }
  return { userId: user.id, email: user.email || "", profile: profile as Profile, company };
}

export async function requireMe(next = "/account"): Promise<Me> {
  const me = await getMe();
  if (!me) redirect(`/login?next=${encodeURIComponent(next)}`);
  return me;
}

/** Signed in, member of a company that is not on hold. (Account prices still need approval; list prices do not.) */
export const canBuy = (c: Company | null) => !!c && c.status !== "suspended";
export async function requireBuyer(next = "/account"): Promise<Me & { company: Company }> {
  const me = await requireMe(next);
  if (!canBuy(me.company)) redirect(me.company ? "/account" : "/account/company");
  return me as Me & { company: Company };
}

export async function requireStaff(): Promise<Me> {
  const me = await requireMe("/admin");
  if (!me.profile.is_staff) redirect("/account");
  return me;
}

/** Same-origin check for route handlers that change data (server actions already check this). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === (req.headers.get("x-forwarded-host") || req.headers.get("host")); }
  catch { return false; }
}
