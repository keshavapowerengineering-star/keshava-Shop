import "server-only";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Reads every row of a query, 1,000 at a time (Supabase returns at most 1,000 rows per request).
 *  `page(from, to)` must build the query with a stable .order(...) and end in .range(from, to). */
export async function selectAll<T>(page: (from: number, to: number) => Page<T>, size = 1000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < size) return out;
  }
}

/** Runs `fn` over `items` in slices (for upserts and `in (...)` lists that would be too long in one request). */
export async function inSlices<T>(items: T[], size: number, fn: (slice: T[]) => PromiseLike<{ error: { message: string } | null }>) {
  for (let i = 0; i < items.length; i += size) {
    const { error } = await fn(items.slice(i, i + size));
    if (error) throw new Error(error.message);
  }
}
