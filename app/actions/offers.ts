"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { IMAGE_BUCKET, IMAGE_MAX, IMAGE_TYPES } from "@/lib/images";
import { THEMES, type Offer } from "@/lib/offers";
import type { FormState } from "@/components/form";

const str = (f: FormData, k: string, n = 200) => String(f.get(k) || "").trim().slice(0, n);
const date = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const refresh = () => { revalidateTag("offers"); revalidatePath("/offers"); revalidatePath("/"); revalidatePath("/admin/offers"); };

/** Add or change an offer (Admin -> Offers). */
export async function saveOffer(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const id = str(f, "id", 40);
  const link = str(f, "link", 300) || "/offers";
  const row: Partial<Offer> & { updated_at: string } = {
    title: str(f, "title", 90), subtitle: str(f, "subtitle", 200), badge: str(f, "badge", 40), link, cta: str(f, "cta", 30) || "Shop now",
    theme: (THEMES as string[]).includes(str(f, "theme", 10)) ? (str(f, "theme", 10) as Offer["theme"]) : "teal",
    starts_on: date(str(f, "starts_on", 10)), ends_on: date(str(f, "ends_on", 10)),
    on_home: f.get("on_home") === "on", active: f.get("active") === "on", sort: Number(str(f, "sort", 6)) || 0, updated_at: new Date().toISOString(),
  };
  if ((row.title || "").length < 3) return { error: "Please give the offer a title (3 characters or more)." };
  if (!/^\/(?!\/)/.test(link)) return { error: "The link must be a page of the shop, starting with / (for example /cables or /p/frls-wire)." };
  if (row.starts_on && row.ends_on && row.ends_on < row.starts_on) return { error: "The end date is before the start date." };
  const pic = f.get("image");
  if (pic instanceof File && pic.size > 0) {
    const ext = IMAGE_TYPES[pic.type];
    if (!ext) return { error: "The banner picture must be a JPG, PNG or WebP file." };
    if (pic.size > IMAGE_MAX) return { error: "The banner picture is larger than 2 MB. Please make it smaller and try again." };
    if (f.get("image_rights") !== "on") return { error: "Please tick that you own the picture or the brand allows you to use it." };
    const path = `offers/${Date.now()}.${ext}`;
    const { error } = await db.storage.from(IMAGE_BUCKET).upload(path, pic, { contentType: pic.type, cacheControl: "31536000", upsert: false });
    if (error) return { error: "Could not upload the picture: " + error.message };
    row.image_path = path;
  } else if (f.get("image_remove") === "on") row.image_path = "";
  const before = id ? (await db.from("offers").select("image_path").eq("id", id).maybeSingle()).data : null;
  const { error } = id ? await db.from("offers").update(row).eq("id", id) : await db.from("offers").insert(row);
  if (error) return { error: /relation .*offers/.test(error.message) ? "The offers table is not set up yet: run npm run load:all (or migration 0007_offers.sql)." : "Could not save the offer: " + error.message };
  if (before?.image_path && "image_path" in row && before.image_path !== row.image_path) await db.storage.from(IMAGE_BUCKET).remove([before.image_path]);
  refresh();
  redirect("/admin/offers?saved=1");
}

export async function deleteOffer(f: FormData) {
  await requireStaff();
  const db = adminClient();
  const id = str(f, "id", 40);
  const { data } = await db.from("offers").delete().eq("id", id).select("image_path");
  if (data?.[0]?.image_path) await db.storage.from(IMAGE_BUCKET).remove([data[0].image_path]);
  refresh();
  redirect("/admin/offers");
}
