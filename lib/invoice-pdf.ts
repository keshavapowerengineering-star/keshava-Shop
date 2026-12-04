// GST tax invoice as a PDF (A4), built with pdf-lib's standard fonts. No server files or fonts needed.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { SELLER } from "./config";
import { STATES } from "./gst";
import { amountInWords, rs } from "./money";

export type InvoiceParty = { name: string; gstin?: string | null; address: string; city: string; state_code: string; pincode: string; contact_name?: string | null; phone?: string | null };
export type InvoiceData = {
  number: string; date: Date; orderNumber: string; poNumber?: string | null; paymentNote: string;
  billTo: InvoiceParty; shipTo: InvoiceParty; placeOfSupply: string; sellerEmail?: string;
  lines: { name: string; option: string; brand?: string; hsn: string; qty: number; unit: string; rate: number; gst_rate: number; taxable: number; tax: number }[];
  subtotal: number; cgst: number; sgst: number; igst: number; total: number;
  irn?: string | null;
  /** "quote" prints a quotation instead of a tax invoice. */
  kind?: "invoice" | "quote"; validUntil?: string | null; delivery?: string | null; notes?: string | null;
};

// Standard PDF fonts only cover WinAnsi; swap the few other characters the catalogue uses.
const SWAP: Record<string, string> = { "₹": "Rs.", "₂": "2", "³": "3", "²": "2", "Ω": "ohm", "−": "-", "≤": "<=", "≥": ">=", "→": "->", "✓": "" };
export function pdfSafe(s: string): string {
  return Array.from(s ?? "").map((ch) => {
    if (SWAP[ch] !== undefined) return SWAP[ch];
    const c = ch.charCodeAt(0);
    if (c === 9 || c === 10) return " ";
    if (c < 32) return "";
    if (c <= 255 || "–—‘’“”•…€™".includes(ch)) return ch;
    return "?";
  }).join("");
}

const A4 = { w: 595.28, h: 841.89 };
const M = 36;
const ink = rgb(0.07, 0.08, 0.12), dim = rgb(0.38, 0.41, 0.5), rule = rgb(0.78, 0.8, 0.86), band = rgb(0.93, 0.94, 0.97);

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of pdfSafe(text).split(/\n/)) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const t = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(t, size) <= width) { line = t; continue; }
      if (line) out.push(line);
      line = word;
      while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {   // very long token
        let k = line.length - 1;
        while (k > 1 && font.widthOfTextAtSize(line.slice(0, k), size) > width) k--;
        out.push(line.slice(0, k)); line = line.slice(k);
      }
    }
    out.push(line);
  }
  return out;
}

export async function invoicePdf(d: InvoiceData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const isQ = d.kind === "quote";
  doc.setTitle(`${isQ ? "Quotation" : "Tax invoice"} ${d.number}`); doc.setAuthor(SELLER.name); doc.setCreator("shop.keshavapower.in");
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const text = (s: string, x: number, yy: number, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; right?: number } = {}) => {
    const size = o.size ?? 9, font = o.font ?? reg, t = pdfSafe(s);
    const xx = o.right !== undefined ? o.right - font.widthOfTextAtSize(t, size) : x;
    page.drawText(t, { x: xx, y: yy, size, font, color: o.color ?? ink });
  };
  const hr = (yy: number, x1 = M, x2 = A4.w - M) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: 0.6, color: rule });
  const intra = d.placeOfSupply === SELLER.stateCode;
  const pages: PDFPage[] = [page];

  // ---- heading
  text(isQ ? "QUOTATION" : "TAX INVOICE", M, y - 14, { size: 16, font: bold });
  text(isQ ? SELLER.tradeName : "Original for recipient", 0, y - 12, { size: 8, color: dim, right: A4.w - M });
  y -= 32; hr(y); y -= 14;

  // ---- seller (left) and invoice facts (right)
  const colR = A4.w / 2 + 10;
  const seller = [SELLER.address, `${SELLER.city} ${SELLER.pincode}, ${SELLER.stateName}`, `GSTIN: ${SELLER.gstin}   State code: ${SELLER.stateCode}`,
    `Phone: ${SELLER.phone}${d.sellerEmail ? "   Email: " + d.sellerEmail : ""}`];
  text(SELLER.name, M, y, { size: 11, font: bold });
  let ly = y - 13;
  for (const l of seller) for (const w of wrap(l, reg, 8.5, colR - M - 14)) { text(w, M, ly, { size: 8.5 }); ly -= 11; }
  const dt = (x: Date) => x.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const facts: [string, string][] = isQ
    ? [["Quote no.", d.number], ["Date", dt(d.date)], ...(d.poNumber ? [["Your reference", d.poNumber] as [string, string]] : []),
       ...(d.validUntil ? [["Valid until", dt(new Date(d.validUntil))] as [string, string]] : []), ...(d.delivery ? [["Delivery", d.delivery] as [string, string]] : []),
       ["Prices", "Ex-GST; GST extra as shown"]]
    : [["Invoice no.", d.number], ["Invoice date", dt(d.date)],
       ["Order no.", d.orderNumber], ...(d.poNumber ? [["Buyer PO no.", d.poNumber] as [string, string]] : []),
       ["Place of supply", `${STATES[d.placeOfSupply] || ""} (${d.placeOfSupply})`], ["Reverse charge", "No"], ["Payment", d.paymentNote]];
  let ry = y;
  for (const [k, v] of facts) { text(k, colR, ry, { size: 8.5, color: dim }); for (const w of wrap(v, bold, 8.5, A4.w - M - colR - 84)) { text(w, colR + 84, ry, { size: 8.5, font: bold }); ry -= 11; } ry -= 1; }
  y = Math.min(ly, ry) - 8; hr(y); y -= 14;

  // ---- bill to / ship to
  const party = (title: string, p: InvoiceParty, x: number, width: number) => {
    let yy = y;
    text(title, x, yy, { size: 7.5, font: bold, color: dim }); yy -= 12;
    for (const w of wrap(p.name, bold, 9.5, width)) { text(w, x, yy, { size: 9.5, font: bold }); yy -= 12; }
    const ls = [p.address, [p.city, p.pincode].filter(Boolean).join(" "), ...(STATES[p.state_code] ? [`State: ${STATES[p.state_code]} (${p.state_code})`] : []),
      ...(p.gstin ? [`GSTIN: ${p.gstin}`] : isQ ? [] : ["GSTIN: Unregistered"]), ...(p.contact_name || p.phone ? [[p.contact_name, p.phone].filter(Boolean).join(", ")] : [])].filter(Boolean);
    for (const l of ls) for (const w of wrap(l, reg, 8.5, width)) { text(w, x, yy, { size: 8.5 }); yy -= 11; }
    return yy;
  };
  const by = party(isQ ? "QUOTED TO" : "BILL TO", d.billTo, M, colR - M - 14);
  const sy = isQ ? by : party("SHIP TO", d.shipTo, colR, A4.w - M - colR);
  y = Math.min(by, sy) - 8;

  // ---- line items
  const cols = intra
    ? [["#", 18], ["Description", 176], ["HSN/SAC", 46], ["Qty", 50], ["Rate", 58], ["Taxable", 64], ["GST %", 34], ["Tax", 77]] as const
    : [["#", 18], ["Description", 176], ["HSN/SAC", 46], ["Qty", 50], ["Rate", 58], ["Taxable", 64], ["IGST %", 34], ["IGST", 77]] as const;
  const xs: number[] = []; { let x = M; for (const [, w] of cols) { xs.push(x); x += w; } }
  const right = (i: number) => xs[i] + cols[i][1] - 4;
  const header = () => {
    page.drawRectangle({ x: M, y: y - 5, width: A4.w - 2 * M, height: 17, color: band });
    cols.forEach(([h], i) => text(h, xs[i] + 3, y, { size: 7.5, font: bold, right: i >= 3 ? right(i) : undefined }));
    y -= 18;
  };
  header();
  const newPage = () => {
    text("Continued on next page", M, M + 6, { size: 7.5, color: dim });
    page = doc.addPage([A4.w, A4.h]); pages.push(page); y = A4.h - M;
    text(`${isQ ? "Quotation" : "Tax invoice"} ${d.number} (continued)`, M, y - 10, { size: 9, font: bold }); y -= 30; header();
  };
  d.lines.forEach((l, i) => {
    const desc = wrap([l.name, l.option, l.brand ? `Make: ${l.brand}` : ""].filter(Boolean).join(" - "), reg, 8.5, cols[1][1] - 6);
    const h = (desc.length - 1) * 10.5 + 17;
    if (y - h < M + 24) newPage();
    text(String(i + 1), xs[0] + 3, y, { size: 8.5 });
    desc.forEach((w, k) => text(w, xs[1] + 3, y - k * 10.5, { size: 8.5 }));
    text(l.hsn || "-", xs[2] + 3, y, { size: 8.5 });
    text(`${Number(l.qty).toLocaleString("en-IN")} ${l.unit}`, 0, y, { size: 8.5, right: right(3) });
    text(rs(l.rate), 0, y, { size: 8.5, right: right(4) });
    text(rs(l.taxable), 0, y, { size: 8.5, right: right(5) });
    text(`${Number(l.gst_rate)}`, 0, y, { size: 8.5, right: right(6) });
    text(rs(l.tax), 0, y, { size: 8.5, right: right(7) });
    hr(y - h + 11); y -= h;
  });

  // ---- totals (keep together with words and signature)
  if (y < 200) newPage();
  y -= 6;
  const tot: [string, number][] = [["Taxable value", d.subtotal], ...(intra ? [["CGST", d.cgst], ["SGST", d.sgst]] as [string, number][] : [["IGST", d.igst]] as [string, number][])];
  const tx = A4.w - M - 210;
  for (const [k, v] of tot) { text(k, tx, y, { size: 9, color: dim }); text("Rs. " + rs(v), 0, y, { size: 9, right: A4.w - M }); y -= 13; }
  page.drawRectangle({ x: tx - 6, y: y - 6, width: 216, height: 19, color: band });
  text(isQ ? "Total incl. GST" : "Invoice total", tx, y, { size: 10, font: bold }); text("Rs. " + rs(d.total), 0, y, { size: 10, font: bold, right: A4.w - M });
  y -= 24;
  for (const w of wrap("Amount in words: " + amountInWords(d.total), reg, 8.5, A4.w - 2 * M)) { text(w, M, y, { size: 8.5 }); y -= 11; }
  if (d.irn) { y -= 2; for (const w of wrap("IRN: " + d.irn, reg, 7.5, A4.w - 2 * M)) { text(w, M, y, { size: 7.5, color: dim }); y -= 10; } }

  y -= 14; hr(y); y -= 14;
  if (isQ && d.notes) { y -= 4; for (const w of wrap(d.notes, reg, 8.5, A4.w - 2 * M)) { text(w, M, y, { size: 8.5 }); y -= 11; } }
  const terms = isQ
    ? ["GST shown at today's rates; CGST + SGST for delivery in Odisha, IGST elsewhere. Make and model as stated or equivalent to your specification.",
       "Cut-length cable and special-order items are not returnable unless faulty.", "Subject to Cuttack jurisdiction."]
    : ["Goods once sold are subject to the terms in our quotation. Cut-length cable and special-order items are not returnable unless faulty.",
       "Certified that the particulars given above are true and correct.", "Subject to Cuttack jurisdiction."];
  for (const t of terms) for (const w of wrap(t, reg, 7.5, A4.w / 2 - M)) { text(w, M, y, { size: 7.5, color: dim }); y -= 10; }
  const sx = A4.w - M - 200;
  text(`For ${SELLER.name}`, sx, y + 10 + terms.length * 10 - 10, { size: 8.5, font: bold });
  text("Authorised signatory", sx, y - 18, { size: 8.5, color: dim });
  text(isQ ? "This is a computer-generated quotation." : "This is a computer-generated invoice.", M, M - 6, { size: 7, color: dim });

  pages.forEach((p, i) => p.drawText(`Page ${i + 1} of ${pages.length}`, { x: A4.w - M - 50, y: M - 6, size: 7, font: reg, color: dim }));
  return doc.save();
}
