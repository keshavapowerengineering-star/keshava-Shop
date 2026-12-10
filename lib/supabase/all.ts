import "server-only";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Reads every row of a query, 1,000 at a time (Supabase returns at most 1,000 rows per request).
 *  `page(from, to)` must build the query with a stable .order(...) and end in .range(from, to).
 *  The first page is read alone (most queries fit in it); after that, `parallel` pages are read at once, so
 *  17,000 price rows take 4 round trips to the database instead of 18. */
export async function selectAll<T>(page: (from: number, to: number) => Page<T>, size = 1000, parallel = 6): Promise<T[]> {
  const first = await page(0, size - 1);
  if (first.error) throw new Error(first.error.message);
  const out: T[] = [...(first.data || [])];
  if (!first.data || first.data.length < size) return out;
  for (let start = size; ; start += size * parallel) {
    const wave = await Promise.all(Array.from({ length: parallel }, (_, i) => page(start + i * size, start + (i + 1) * size - 1)));
    for (const { data, error } of wave) {
      if (error) throw new Error(error.message);
      out.push(...(data || []));
      if (!data || data.length < size) return out;
    }
  }
}

/** Runs `fn` over `items` in slices (for upserts and `in (...)` lists that would be too long in one request). */
export async function inSlices<T>(items: T[], size: number, fn: (slice: T[]) => PromiseLike<{ error: { message: string } | null }>) {
  for (let i = 0; i < items.length; i += size) {
    const { error } = await fn(items.slice(i, i + size));
    if (error) throw new Error(error.message);
  }
}
