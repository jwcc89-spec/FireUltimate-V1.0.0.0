/**
 * Sends one email. MESSAGING_MODE=log (the default) only records it; live sends need MESSAGING_MODE=live,
 * RESEND_API_KEY and EMAIL_FROM. Keys come from the environment only, never from the database or the browser.
 */
export function messagingMode(env = process.env) {
  return String(env.MESSAGING_MODE ?? "").trim().toLowerCase() === "live" ? "live" : "log";
}

export async function sendEmail({ to, subject, body }, { env = process.env, fetchImpl = fetch } = {}) {
  if (messagingMode(env) !== "live") return { ok: true, mode: "log" };
  const apiKey = String(env.RESEND_API_KEY ?? "").trim();
  const from = String(env.EMAIL_FROM ?? "").trim();
  if (!apiKey || !from) return { ok: false, mode: "live", error: "Email is not set up on the server." };
  const result = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text: body }),
  });
  if (!result.ok) return { ok: false, mode: "live", error: `Email service answered ${result.status}.` };
  return { ok: true, mode: "live" };
}
