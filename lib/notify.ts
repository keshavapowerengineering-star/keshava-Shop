import "server-only";
// Optional email alert to Keshava staff (Resend free tier). Silently skipped when not configured.
export async function alertStaff(subject: string, text: string) {
  const key = process.env.RESEND_API_KEY, to = process.env.ALERT_EMAIL_TO;
  if (!key || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.ALERT_EMAIL_FROM || "shop@keshavapower.in", to: to.split(",").map((s) => s.trim()), subject, text }),
    });
  } catch (e) { console.error("alert email failed", e); }
}
