"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMe, requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { validateGSTIN, STATES } from "@/lib/gst";
import { alertStaff } from "@/lib/notify";
import { siteUrl } from "@/lib/config";
import type { FormState } from "@/components/form";

const str = (f: FormData, k: string, n = 300) => String(f.get(k) || "").trim().slice(0, n);
const PIN = /^[1-9][0-9]{5}$/;

export async function registerCompany(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe("/account/company");
  if (me.company) return { error: "You are already part of a company account." };
  const name = str(f, "name", 200), address = str(f, "billing_address", 500), city = str(f, "city", 100), pincode = str(f, "pincode", 6);
  const unregistered = f.get("unregistered") === "on";
  let gstin: string | null = null, state = str(f, "state_code", 2);
  if (!unregistered) {
    const v = validateGSTIN(str(f, "gstin", 15));
    if (!v.ok) return { error: v.error };
    gstin = v.gstin; state = v.stateCode;
  }
  if (name.length < 2 || !address || !city) return { error: "Please fill in the company name and billing address." };
  if (!PIN.test(pincode)) return { error: "Please enter a 6-digit PIN code." };
  if (!STATES[state]) return { error: "Please choose the state." };
  const db = adminClient();
  if (gstin) {
    const { data: ex } = await db.from("companies").select("id").eq("gstin", gstin).maybeSingle();
    if (ex) return { error: "This GSTIN already has an account with us. Ask a colleague who uses it to invite you from Account → Company & team." };
  }
  const { data: co, error } = await db.from("companies").insert({ name, gstin, state_code: state, billing_address: address, city, pincode, created_by: me.userId }).select("id").single();
  if (error || !co) return { error: "Could not save the company. Please try again." };
  await db.from("profiles").update({ company_id: co.id, role: "owner" }).eq("id", me.userId);
  await db.from("company_addresses").insert({ company_id: co.id, label: "Billing address", address, city, state_code: state, pincode, contact_name: me.profile.full_name, phone: me.profile.phone });
  await alertStaff(`New business account to approve: ${name}`, `${name}\nGSTIN: ${gstin || "unregistered"}\n${address}, ${city} ${pincode}\nBy: ${me.profile.full_name} (${me.email}, ${me.profile.phone || "-"})\n\nApprove: ${siteUrl()}/admin/companies/${co.id}`);
  revalidatePath("/account");
  return { ok: "Company added. We will check the GSTIN and approve the account, usually within one working day." };
}

async function requireOwner() {
  const me = await requireMe("/account/company");
  if (!me.company || me.profile.role !== "owner") throw new Error("Only the company account owner can do this.");
  return me as typeof me & { company: NonNullable<typeof me.company> };
}

export async function updateCompany(_: FormState, f: FormData): Promise<FormState> {
  let me; try { me = await requireOwner(); } catch (e) { return { error: (e as Error).message }; }
  const name = str(f, "name", 200), address = str(f, "billing_address", 500), city = str(f, "city", 100), pincode = str(f, "pincode", 6);
  if (name.length < 2 || !address || !city || !PIN.test(pincode)) return { error: "Please fill in every field (6-digit PIN code)." };
  await adminClient().from("companies").update({ name, billing_address: address, city, pincode }).eq("id", me.company.id);
  revalidatePath("/account/company");
  return { ok: "Saved. (To change the GSTIN, please contact us.)" };
}

export async function addAddress(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireMe("/account/company");
  if (!me.company) return { error: "Add your company first." };
  const row = { company_id: me.company.id, label: str(f, "label", 80), address: str(f, "address", 500), city: str(f, "city", 100), state_code: str(f, "state_code", 2), pincode: str(f, "pincode", 6), contact_name: str(f, "contact_name", 120) || null, phone: str(f, "phone", 20) || null };
  if (!row.label || !row.address || !row.city || !STATES[row.state_code] || !PIN.test(row.pincode)) return { error: "Please fill in the site name, address, city, state and a 6-digit PIN code." };
  await adminClient().from("company_addresses").insert(row);
  revalidatePath("/account/company"); revalidatePath("/checkout");
  return { ok: "Delivery address added." };
}

export async function deleteAddress(f: FormData) {
  const me = await requireMe("/account/company");
  if (!me.company) return;
  await adminClient().from("company_addresses").delete().eq("id", str(f, "id", 40)).eq("company_id", me.company.id);
  revalidatePath("/account/company");
}

export async function inviteMember(_: FormState, f: FormData): Promise<FormState> {
  let me; try { me = await requireOwner(); } catch (e) { return { error: (e as Error).message }; }
  const email = str(f, "email", 200).toLowerCase(), role = f.get("role") === "owner" ? "owner" : "buyer";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email." };
  const db = adminClient();
  const { data: inv, error } = await db.from("company_invites").insert({ company_id: me.company.id, email, role, invited_by: me.userId }).select("token").single();
  if (error || !inv) return { error: "Could not create the invite." };
  revalidatePath("/account/company");
  return { ok: `Invite created. Send this link to ${email} (valid 14 days): ${siteUrl()}/invite/${inv.token}` };
}

export async function revokeInvite(f: FormData) {
  const me = await requireOwner();
  await adminClient().from("company_invites").delete().eq("id", str(f, "id", 40)).eq("company_id", me.company.id).is("accepted_at", null);
  revalidatePath("/account/company");
}

export async function removeMember(f: FormData) {
  const me = await requireOwner();
  const uid = str(f, "user_id", 40);
  if (uid === me.userId) return;
  await adminClient().from("profiles").update({ company_id: null, role: "buyer" }).eq("id", uid).eq("company_id", me.company.id);
  await adminClient().from("cart_items").delete().eq("user_id", uid);
  revalidatePath("/account/company");
}

export async function acceptInvite(_: FormState, f: FormData): Promise<FormState> {
  const me = await getMe();
  const token = str(f, "token", 40);
  if (!me) redirect(`/login?next=/invite/${token}`);
  if (me.company) return { error: "You are already part of a company account. Ask us if you need to move to another company." };
  const db = adminClient();
  const { data: inv } = await db.from("company_invites").select("*").eq("token", token).maybeSingle();
  if (!inv || inv.accepted_at || new Date(inv.expires_at) < new Date()) return { error: "This invite has expired or was already used. Ask for a new one." };
  if (inv.email.toLowerCase() !== me.email.toLowerCase()) return { error: `This invite is for ${inv.email}. Please log in with that email.` };
  await db.from("profiles").update({ company_id: inv.company_id, role: inv.role }).eq("id", me.userId);
  await db.from("company_invites").update({ accepted_at: new Date().toISOString(), accepted_by: me.userId }).eq("id", inv.id);
  redirect("/account");
}
