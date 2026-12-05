import Link from "next/link";

/** Admin price grids: switch between the ordinary products and one brand catalogue line at a time. */
export function LinePicker({ base, lines, show }: { base: string; lines: { id: string; name: string; n: number }[]; show?: string }) {
  if (!lines.length) return null;
  return (
    <form method="get" action={base} className="scope tight inline-form">
      <div className="field"><label htmlFor="show">Show prices of</label>
        <select id="show" name="show" defaultValue={show || ""}>
          <option value="">Products by size / rating</option>
          <optgroup label="Brand catalogue lines (one at a time)">{lines.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.n} catalogue nos.)</option>)}</optgroup>
        </select></div>
      <button className="btn" type="submit">Show</button>
      {show && <Link href={base}>Back to products by size</Link>}
    </form>
  );
}
