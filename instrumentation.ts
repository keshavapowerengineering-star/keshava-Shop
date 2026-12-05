// Next.js calls onRequestError for errors in pages, API routes, server actions and middleware.
// They go to the error_log table (Admin -> Health) and, at most every 30 minutes, an email to staff.
export async function register() { /* nothing to set up */ }

export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;          // middleware (edge): Netlify's logs have it
  const e = err as Error & { digest?: string };
  if (e?.digest?.startsWith("NEXT_")) return;                  // redirects and 404s are not errors
  const { recordError } = await import("./lib/errors");
  await recordError({ path: `${request.method} ${request.path}`, kind: context.routeType, message: `${e?.name || "Error"}: ${e?.message || String(err)}\n${(e?.stack || "").split("\n").slice(1, 6).join("\n")}`, digest: e?.digest });
}
