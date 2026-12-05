"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { loadQuote, saveQuote, type QItem } from "@/lib/quote-list";
import { Turnstile } from "./turnstile";

type Prefill = { name: string; company: string; phone: string; email: string; gstin: string } | null;

export function RfqForm({ wa, prefill }: { wa: string; prefill: Prefill }) {
  const [items, setItems] = useState<QItem[]>([]);
  const [note, setNote] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const sync = () => setItems(loadQuote().slice());
    sync(); window.addEventListener("kp-rfq", sync);
    return () => window.removeEventListener("kp-rfq", sync);
  }, []);
  const update = (i: number, q: string) => { const l = loadQuote().slice(); l[i] = { ...l[i], q }; saveQuote(l); };
  const remove = (i: number) => { const l = loadQuote().slice(); l.splice(i, 1); saveQuote(l); };

  function compose(f: HTMLFormElement) {
    const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement | null)?.value || "").trim();
    const L = ["Quote request — Keshava Industrial Supplies", ""];
    if (items.length) { L.push("Items:"); items.forEach((it, k) => L.push(`${k + 1}. ${it.n}${it.o ? " (" + it.o + ")" : ""} — ${it.q ? it.q + " " + it.u : "qty to confirm"} [${it.c}]`)); }
    if (v("more")) L.push("", "Other items: " + v("more"));
    L.push("", "Deliver to: " + (v("deliver_to") || "—"), "Needed by: " + v("need_by"), "Installation: " + v("install"));
    if (v("reference")) L.push("Reference: " + v("reference"));
    L.push("", "From: " + (v("name") || "—") + (v("company") ? " (" + v("company") + ")" : ""));
    if (v("phone")) L.push("Phone: " + v("phone")); if (v("email")) L.push("Email: " + v("email")); if (v("gstin")) L.push("GSTIN: " + v("gstin").toUpperCase());
    return L.join("\n");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget, via = ((e.nativeEvent as SubmitEvent).submitter as HTMLElement | null)?.dataset.via || "net";
    const fd = new FormData(f);
    const file = fd.get("boq") as File | null;
    const hasFile = !!file && file.size > 0;
    if (!items.length && !String(fd.get("more") || "").trim() && !hasFile) { setNote("Please add at least one item, type your list, or attach a BOQ."); return; }
    if (!String(fd.get("name") || "").trim() || !(String(fd.get("phone") || "").trim() || String(fd.get("email") || "").trim())) { setNote("Please add your name and a phone number or email."); return; }
    if (hasFile && file.size > 8 * 1024 * 1024) { setNote("The file is over 8 MB. Please send a smaller file, or send it on WhatsApp."); return; }
    if (via === "wa") {
      window.open(wa + "?text=" + encodeURIComponent(compose(f) + (hasFile ? "\n\n(I will send the BOQ file here.)" : "")), "_blank", "noopener");
      setNote("Opening WhatsApp with your list…"); return;
    }
    setBusy(true); setNote(hasFile ? "Uploading your file…" : "Sending…");
    try {
      fd.delete("boq");
      if (hasFile) {
        const r = await fetch("/api/rfq/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: file.name, size: file.size }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error);
        const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
        const up = await sb.storage.from("boq").uploadToSignedUrl(j.path, j.token, file, { contentType: file.type || "application/octet-stream" });
        if (up.error) throw new Error("The file could not be uploaded. Please try again, or send it on WhatsApp.");
        fd.set("boq_path", j.path); fd.set("boq_name", file.name);
        setNote("Sending…");
      }
      fd.set("items_json", JSON.stringify(items));
      const r = await fetch("/api/rfq", { method: "POST", body: fd });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      saveQuote([]); setSent(j.number || "sent"); f.reset();
    } catch (err) {
      setNote(<>{(err as Error).message || "Something went wrong."} You can also <a href={wa}>WhatsApp us</a>.</>);
      window.turnstile?.reset();
    } finally { setBusy(false); }
  }

  if (sent) return (
    <div className="scope sent-box"><span className="lab">Request received</span><h2>Thank you. Your list has reached us.</h2>
      <p>Reference <b>{sent}</b>. We will send a GST quote, usually within one working day.{prefill ? <> You will also see the quote under <Link href="/account/quotes">Account → Quotes</Link>.</> : null}</p>
      <p><Link className="btn" href="/">Back to supplies</Link></p></div>
  );

  return (
    <form ref={form} onSubmit={submit} className="scope" noValidate>
      <p className="hp" aria-hidden="true"><label>Leave empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
      <div className="st1"><span className="lab"><b>01</b> Your items</span>
        {items.length ? (
          <ul className="rq">{items.map((it, i) => (
            <li key={i}><div><b>{it.n}</b><small>{it.o ? it.o + " · " : ""}{it.c}</small></div>
              <input type="text" inputMode="decimal" placeholder={`Qty (${it.u})`} value={it.q || ""} aria-label={`Quantity for ${it.n}`} onChange={(e) => update(i, e.target.value)} />
              <button type="button" className="rm" aria-label={`Remove ${it.n}`} onClick={() => remove(i)}>×</button></li>))}</ul>
        ) : <p className="note">Your quote list is empty. <Link href="/">Browse supplies</Link>, or type your items below.</p>}
        <div className="field"><label htmlFor="more">Other items, or paste your list (item, rating, quantity)</label><textarea id="more" name="more" rows={5} placeholder="e.g. 4C x 16 sq mm Al armoured cable – 300 m" /></div>
        <div className="field"><label htmlFor="boq">Upload BOQ, indent or drawing (PDF, Excel or photo, max 8 MB)</label><input id="boq" name="boq" type="file" accept=".pdf,.xls,.xlsx,.csv,.doc,.docx,.jpg,.jpeg,.png" /></div></div>
      <div className="st1"><span className="lab"><b>02</b> Delivery</span>
        <div className="row2"><div className="field"><label htmlFor="dloc">Deliver to (city / site)</label><input id="dloc" name="deliver_to" placeholder="e.g. Paradip" /></div>
          <div className="field"><label htmlFor="need_by">Needed by</label><select id="need_by" name="need_by"><option>Urgent — this week</option><option>Within 2–4 weeks</option><option>Budget quote only</option></select></div></div>
        <div className="row2"><div className="field"><label htmlFor="install">Installation</label><select id="install" name="install"><option>Supply only</option><option>Supply + installation</option></select></div>
          <div className="field"><label htmlFor="ref">Tender / indent no. (optional)</label><input id="ref" name="reference" /></div></div></div>
      <div className="st1"><span className="lab"><b>03</b> Your details</span>
        <div className="row2"><div className="field"><label htmlFor="rn">Name</label><input id="rn" name="name" autoComplete="name" required defaultValue={prefill?.name} /></div><div className="field"><label htmlFor="rc">Company</label><input id="rc" name="company" autoComplete="organization" defaultValue={prefill?.company} /></div></div>
        <div className="row2"><div className="field"><label htmlFor="rp">Phone</label><input id="rp" type="tel" name="phone" autoComplete="tel" defaultValue={prefill?.phone} /></div><div className="field"><label htmlFor="rm">Email</label><input id="rm" type="email" name="email" autoComplete="email" defaultValue={prefill?.email} /></div></div>
        <div className="field"><label htmlFor="gst">GSTIN (for the invoice, optional)</label><input id="gst" name="gstin" maxLength={15} style={{ textTransform: "uppercase" }} defaultValue={prefill?.gstin} /></div></div>
      <Turnstile />
      <div className="hero-cta"><button className="btn solid" type="submit" data-via="net" disabled={busy}>Send for quote <span className="ar">→</span></button><button className="btn wa" type="submit" data-via="wa" disabled={busy}>Send on WhatsApp</button></div>
      <div className="notice" role="status">{note}</div>
    </form>
  );
}
