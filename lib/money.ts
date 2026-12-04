// Indian number formatting and amount in words (for invoices).

const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const inr = (n: number | string) => "₹" + fmt.format(Number(n));
/** Plain "Rs." version for the PDF, whose built-in font has no ₹ glyph. */
export const rs = (n: number | string) => fmt.format(Number(n));

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function upto99(n: number): string {
  return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
}
function upto999(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? ONES[h] + " Hundred" : "", r ? upto99(r) : ""].filter(Boolean).join(" ");
}
function intWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push(intWords(crore) + " Crore");
  if (lakh) parts.push(upto99(lakh) + " Lakh");
  if (thousand) parts.push(upto99(thousand) + " Thousand");
  if (n) parts.push(upto999(n));
  return parts.join(" ");
}

/** 123456.5 -> "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Fifty Paise Only" */
export function amountInWords(amount: number): string {
  const paise = Math.round(amount * 100);
  const rupees = Math.floor(paise / 100), p = paise % 100;
  return "Rupees " + intWords(rupees) + (p ? " and " + upto99(p) + " Paise" : "") + " Only";
}
