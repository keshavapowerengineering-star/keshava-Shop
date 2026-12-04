import { NextResponse } from "next/server";
import { userClient } from "@/lib/supabase/server";

// Email confirmation and password-reset links land here (PKCE code exchange).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const n = url.searchParams.get("next") || "/account";
  const next = n.startsWith("/") && !n.startsWith("//") ? n : "/account";
  if (code) {
    const sb = await userClient();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/login?e=link", url.origin));
}
