import { STATES } from "@/lib/gst";
export function StateSelect({ name = "state_code", id, value }: { name?: string; id: string; value?: string }) {
  return (
    <select id={id} name={name} defaultValue={value || "21"}>
      {Object.entries(STATES).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}
    </select>
  );
}
