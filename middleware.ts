import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Keeps the Supabase login session fresh. Runs only on pages that use the session,
// so the public catalogue stays fully cacheable.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return response;
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  try { await sb.auth.getUser(); } catch { /* auth unreachable: carry on as logged out */ }
  return response;
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/cart", "/checkout", "/pay/:path*", "/invite/:path*", "/login", "/signup", "/quote", "/api/me", "/api/prices", "/api/cart", "/api/rfq", "/api/invoice/:path*", "/api/boq/:path*", "/api/admin/:path*", "/auth/:path*"],
};
