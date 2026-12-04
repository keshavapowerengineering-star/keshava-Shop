"use client";
import { useState } from "react";
import { startPayment } from "@/app/actions/pay";

declare global { interface Window { Cashfree?: (o: { mode: string }) => { checkout: (o: { paymentSessionId: string; redirectTarget?: string }) => Promise<unknown> } } }

function loadSdk(): Promise<void> {
  return new Promise((res, rej) => {
    if (window.Cashfree) return res();
    const s = document.createElement("script");
    s.src = "https://sdk.cashfree.com/js/v3/cashfree.js"; s.onload = () => res(); s.onerror = () => rej(new Error("Could not load the payment page."));
    document.head.appendChild(s);
  });
}

export function PayButton({ orderId, label }: { orderId: string; label: string }) {
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setMsg("");
    try {
      const r = await startPayment(orderId);
      if ("error" in r) { setMsg(r.error); setBusy(false); return; }
      await loadSdk();
      await window.Cashfree!({ mode: r.mode }).checkout({ paymentSessionId: r.sessionId, redirectTarget: "_self" });
    } catch (e) { setMsg((e as Error).message || "Something went wrong."); setBusy(false); }
  }
  return <><button type="button" className="btn solid" onClick={go} disabled={busy}>{busy ? "Opening payment…" : label} <span className="ar">→</span></button>{msg && <p className="notice err" role="alert">{msg}</p>}</>;
}
