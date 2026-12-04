"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function CartQty({ pid, option, brand, qty, unit }: { pid: string; option: string; brand: string; qty: number; unit: string }) {
  const router = useRouter();
  const [v, setV] = useState(String(qty));
  const [busy, setBusy] = useState(false);
  async function send(mode: "set" | "remove") {
    const n = Number(v);
    if (mode === "set" && (!(n > 0) || n === qty)) { setV(String(qty)); return; }
    setBusy(true);
    await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product_id: pid, option, brand, qty: n, mode }) });
    setBusy(false); window.dispatchEvent(new CustomEvent("kp-cart")); router.refresh();
  }
  return (
    <span className="cq">
      <input type="number" min="0" step={unit === "m" ? "0.5" : "1"} value={v} aria-label="Quantity" disabled={busy}
        onChange={(e) => setV(e.target.value)} onBlur={() => send("set")} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send("set"); } }} />
      <small>{unit}</small>
      <button type="button" className="rm" aria-label="Remove" disabled={busy} onClick={() => send("remove")}>×</button>
    </span>
  );
}
