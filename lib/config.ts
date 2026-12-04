// Fixed business details used on pages and GST invoices.
export const SELLER = {
  name: "Keshava Power and Engineering Pvt. Ltd.",
  tradeName: "Keshava Industrial Supplies",
  address: "Plot No. 676/2862, Telengapentha",
  city: "Cuttack",
  pincode: "753011",
  stateCode: "21", // Odisha
  stateName: "Odisha",
  gstin: "21AAMCK1936A1Z1",
  phone: "+91 94381 52292",
  tel: "+919438152292",
  whatsapp: "https://wa.me/919438152292",
  mainSite: "https://keshavapower.in",
} as const;

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://shop.keshavapower.in").replace(/\/$/, "");
export const siteEmail = () => process.env.SITE_EMAIL || "";
