export type Category = { id: string; name: string; blurb: string; sort: number; art_svg: string };
export type Subcategory = { id: string; category_id: string; name: string; description: string; sort: number };
export type Product = {
  id: string; category_id: string; subcategory_id: string; name: string; short: string;
  specs: [string, string][]; options: string[]; unit: string; icon_svg: string;
  hsn: string; gst_rate: number; sort: number; popular: boolean; active: boolean; brands: string[];
  image_path?: string; image_credit?: string;
};
export type Company = {
  id: string; name: string; gstin: string | null; state_code: string; billing_address: string; city: string;
  pincode: string; status: "pending" | "approved" | "suspended"; credit_allowed: boolean; credit_days: number;
  admin_note: string | null; created_at: string;
};
export type Profile = {
  id: string; email: string | null; full_name: string | null; phone: string | null;
  company_id: string | null; role: "owner" | "buyer"; is_staff: boolean;
};
export type Address = {
  id: string; company_id: string; label: string; address: string; city: string; state_code: string;
  pincode: string; contact_name: string | null; phone: string | null;
};
export type OrderStatus = "pending_payment" | "placed" | "confirmed" | "sourcing" | "dispatched" | "delivered" | "cancelled";
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment", placed: "Placed", confirmed: "Confirmed", sourcing: "Being sourced",
  dispatched: "Dispatched", delivered: "Delivered", cancelled: "Cancelled",
};
export const PAYMENT_LABEL: Record<string, string> = { online: "Online (UPI / card / netbanking)", bank_transfer: "Bank transfer (NEFT / RTGS)", credit: "Against invoice (credit)" };
