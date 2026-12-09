/**
 * Sends one text through Twilio's Messaging Service. MESSAGING_MODE=log (the default) only records it.
 * Live sends need MESSAGING_MODE=live, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_MESSAGING_SERVICE_SID.
 * The department's own number (TenantMessagingSettings.smsFromNumber) is passed as From so the text comes from that number.
 * Keys come from the environment only, never from the database or the browser.
 */
import { messagingMode } from "./emailProvider.mjs";

/** Twilio's code for "this person replied STOP". */
export const SMS_OPTED_OUT_CODE = 21610;

export function smsConfigured(env = process.env) {
  return Boolean(
    String(env.TWILIO_ACCOUNT_SID ?? "").trim() &&
      String(env.TWILIO_AUTH_TOKEN ?? "").trim() &&
      String(env.TWILIO_MESSAGING_SERVICE_SID ?? "").trim(),
  );
}

export async function sendSms({ to, body, from = "" }, { env = process.env, fetchImpl = fetch } = {}) {
  if (messagingMode(env) !== "live") return { ok: true, mode: "log" };
  if (!smsConfigured(env)) return { ok: false, mode: "live", error: "Text messaging is not set up on the server." };
  const sid = String(env.TWILIO_ACCOUNT_SID).trim();
  const token = String(env.TWILIO_AUTH_TOKEN).trim();
  const form = new URLSearchParams({
    To: to,
    Body: body,
    MessagingServiceSid: String(env.TWILIO_MESSAGING_SERVICE_SID).trim(),
  });
  if (from) form.set("From", from);
  const result = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
  if (!result.ok) {
    let code = null;
    try {
      code = Number((await result.json())?.code) || null;
    } catch {
      code = null;
    }
    return { ok: false, mode: "live", code, error: code ? `Text service error ${code}.` : `Text service answered ${result.status}.` };
  }
  return { ok: true, mode: "live" };
}
