"use server";
import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/config";
import { allowed, clientIp, humanCheck, NOT_HUMAN, TOO_MANY } from "@/lib/guard";
import type { FormState } from "@/components/form";

const str = (f: FormData, k: string, n = 200) => String(f.get(k) || "").trim().slice(0, n);
const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/account");

export async function login(_: FormState, f: FormData): Promise<FormState> {
  if (!await allowed("login", await clientIp())) return { error: TOO_MANY };
  const sb = await userClient();
  const { error } = await sb.auth.signInWithPassword({ email: str(f, "email"), password: String(f.get("password") || "") });
  if (error) return { error: error.message === "Email not confirmed" ? "Please confirm your email first: open the link we sent you." : "Email or password is not right." };
  redirect(safeNext(str(f, "next", 300)));
}

export async function signup(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email"), password = String(f.get("password") || ""), full_name = str(f, "full_name", 120), phone = str(f, "phone", 20);
  if (!full_name) return { error: "Please enter your name." };
  if (!/^[6-9]\d{9}$/.test(phone.replace(/^(\+91|0)/, "").replace(/\D/g, ""))) return { error: "Please enter a 10-digit mobile number." };
  if (password.length < 8) return { error: "Please use a password of at least 8 characters." };
  const next = safeNext(str(f, "next", 300) || "/account/company");
  const ip = await clientIp();
  if (!await humanCheck(str(f, "cf-turnstile-response", 4000), ip)) return { error: NOT_HUMAN };
  if (!await allowed("signup", ip)) return { error: TOO_MANY };
  const sb = await userClient();
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name, phone }, emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` } });
  if (error) return { error: error.message };
  if (data.session) redirect(next);
  return { ok: "Almost done: we have sent a confirmation link to " + email + ". Open it to finish creating your account." };
}

export async function forgot(_: FormState, f: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!await humanCheck(str(f, "cf-turnstile-response", 4000), ip)) return { error: NOT_HUMAN };
  if (!await allowed("forgot", ip)) return { error: TOO_MANY };
  const sb = await userClient();
  await sb.auth.resetPasswordForEmail(str(f, "email"), { redirectTo: `${siteUrl()}/auth/callback?next=/account/password` });
  return { ok: "If that email has an account, a link to set a new password is on its way." };
}

export async function setPassword(_: FormState, f: FormData): Promise<FormState> {
  const p = String(f.get("password") || "");
  if (p.length < 8) return { error: "Please use at least 8 characters." };
  const sb = await userClient();
  const { error } = await sb.auth.updateUser({ password: p });
  if (error) return { error: error.message };
  return { ok: "Password updated." };
}

export async function logout() {
  const sb = await userClient();
  await sb.auth.signOut();
  redirect("/");
}
