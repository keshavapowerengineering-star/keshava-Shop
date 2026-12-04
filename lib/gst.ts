// GST helpers: state codes, GSTIN validation, tax split and totals. Pure functions (unit-tested).

export const STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya",
  "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Checks format, state code and the check digit of a 15-character GSTIN. */
export function validateGSTIN(input: string): { ok: true; gstin: string; stateCode: string } | { ok: false; error: string } {
  const g = (input || "").trim().toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return { ok: false, error: "GSTIN should be 15 characters, like 21ABCDE1234F1Z5." };
  if (!STATES[g.slice(0, 2)]) return { ok: false, error: "The first two digits are not a valid state code." };
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  const check = CHARS[(36 - (sum % 36)) % 36];
  if (check !== g[14]) return { ok: false, error: "This GSTIN's check digit does not match. Please check for a typing mistake." };
  return { ok: true, gstin: g, stateCode: g.slice(0, 2) };
}

/** Round to paise, avoiding binary-float surprises (1.005 -> 1.01). */
export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type Line = { qty: number; rate: number; gst_rate: number };
export type PricedLine<T extends Line> = T & { taxable: number; tax: number };
export type Totals = { subtotal: number; cgst: number; sgst: number; igst: number; total: number; intraState: boolean };

/**
 * Taxable value and GST per line, then totals. Intra-state supply (place of supply = seller's state)
 * splits each line's tax into equal CGST + SGST; otherwise the whole tax is IGST.
 */
export function priceLines<T extends Line>(lines: T[], placeOfSupply: string, sellerState = "21"): { lines: PricedLine<T>[]; totals: Totals } {
  const intra = placeOfSupply === sellerState;
  let subtotal = 0, cgst = 0, sgst = 0, igst = 0;
  const out = lines.map((l) => {
    const taxable = r2(l.qty * l.rate);
    let tax: number;
    if (intra) {
      const half = r2((taxable * l.gst_rate) / 200);
      cgst += half; sgst += half; tax = r2(half * 2);
    } else {
      tax = r2((taxable * l.gst_rate) / 100);
      igst += tax;
    }
    subtotal += taxable;
    return { ...l, taxable, tax };
  });
  subtotal = r2(subtotal); cgst = r2(cgst); sgst = r2(sgst); igst = r2(igst);
  return { lines: out, totals: { subtotal, cgst, sgst, igst, total: r2(subtotal + cgst + sgst + igst), intraState: intra } };
}

/** Indian financial year label for a date (April to March), e.g. 2026-27. */
export function financialYear(d: Date): string {
  const ist = new Date(d.getTime() + 330 * 60000);
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth() + 1;
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
