import { requireStaff } from "@/lib/auth";

const ITEMS: [string, string, string][] = [
  ["orders", "Orders", "One row per order: company, GSTIN, status, payment, tax split, total, invoice number, addresses."],
  ["order-lines", "Order lines", "Every line of every order: product, size or catalogue number, brand, HSN, quantity, rate, tax."],
  ["invoices", "Invoices", "Every GST invoice issued, with taxable value, CGST, SGST, IGST and total (for your CA)."],
  ["customers", "Customers", "Companies with GSTIN, address, approval and credit terms."],
  ["quote-requests", "Quote requests", "Every RFQ with contact, items and the name of any BOQ file."],
  ["list-prices", "List prices", "Every public list price, before GST (the same format the price import reads)."],
];

/** Admin -> Export: CSV downloads that open in Excel. Keep a copy every week until Supabase backups are on. */
export default async function Export() {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Admin</span><h1>Export</h1>
      <p>Download your data as CSV files that open in Excel. Until daily backups are on (Supabase Pro), download all six every week and keep them safe.</p></div>
      <table className="tbl"><tbody>{ITEMS.map(([k, n, d]) => <tr key={k}><th scope="row">{n}</th><td>{d}</td><td><a className="btn" href={`/api/admin/export/${k}`} download>Download CSV</a></td></tr>)}</tbody></table>
      <p className="note">Dates are India time. Text that Excel would treat as a formula starts with an apostrophe.</p>
    </section>
  );
}
