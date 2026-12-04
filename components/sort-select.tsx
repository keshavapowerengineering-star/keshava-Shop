"use client";
export function SortSelect({ value, options }: { value: string; options: [string, string][] }) {
  return <select id="sort" name="sort" defaultValue={value} onChange={(e) => e.currentTarget.form?.submit()}>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
}
