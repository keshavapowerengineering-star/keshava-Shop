import { ActionForm, Submit } from "./form";
import { importPrices } from "@/app/actions/admin";

/** Bulk import: paste from Excel or upload a CSV with columns  code, size, brand, price, MRP. */
export function ImportPrices({ companyId }: { companyId?: string }) {
  return (
    <details className="imp"><summary><h2>Import from Excel / CSV</h2></summary>
      <ActionForm action={importPrices} className="scope tight">
        {companyId && <input type="hidden" name="company_id" value={companyId} />}
        <p>Columns in this order: <b>product code</b> (e.g. <code>mccb</code> or <code>KIS-MCCB</code>), <b>size</b> (blank = any size), <b>brand</b> (blank = any brand), <b>price before GST</b>{companyId ? "" : <>, <b>MRP</b> (optional)</>}. A header row is fine. New sizes and brands are added to the product automatically.
          Rows without a price are skipped. Start from the template with every product and size: <a href="https://github.com/keshavapowerengineering-star/keshava-shop/blob/main/data/price-list-template.csv">price-list-template.csv</a>.</p>
        <div className="field"><label htmlFor="paste">Paste rows copied from Excel</label><textarea id="paste" name="paste" rows={6} placeholder={"mccb\t100 A 3P\tBrandName\t5400\t6200\nfrls-wire\t1.5 sq mm\t\t1850"} /></div>
        <div className="field"><label htmlFor="file">…or upload a .csv file (Excel: File → Save as → CSV)</label><input id="file" name="file" type="file" accept=".csv,.txt,text/csv" /></div>
        <Submit>Import prices</Submit>
      </ActionForm>
    </details>
  );
}
