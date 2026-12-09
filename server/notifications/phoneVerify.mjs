/**
 * Phone confirmation for text alerts. A 6-digit code is texted to the number on the person's profile.
 * Only a bcrypt hash of the code is stored; it lasts 10 minutes and allows 5 wrong tries.
 * Changing the phone number already clears phoneVerifiedAt (server/modules/personnel.mjs).
 */
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { PublicError } from "../http/publicError.mjs";
import { messagingMode } from "./emailProvider.mjs";
import { textsUsedThisMonth } from "./textLimit.mjs";
import { sendSms } from "./smsProvider.mjs";

export const CODE_MINUTES = 10;
export const MAX_TRIES = 5;
const RESEND_SECONDS = 60;
const E164 = /^\+[1-9]\d{7,14}$/;

export function newCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function sendPhoneCode(prisma, { tenantId, userId }, { now = new Date(), send = sendSms, codeFactory = newCode } = {}) {
  const [details, settings, existing] = await Promise.all([
    prisma.personnelDetails.findUnique({ where: { userId } }),
    prisma.tenantMessagingSettings.findUnique({ where: { tenantId } }),
    prisma.phoneVerification.findUnique({ where: { userId } }),
  ]);
  if (details && details.tenantId !== tenantId) throw new PublicError("Could not find your profile.");
  const phone = String(details?.phone ?? "");
  if (!E164.test(phone)) throw new PublicError("Save a mobile phone number on your profile first.");
  if (!settings?.smsFromNumber) throw new PublicError("Text messaging is not turned on for your department yet. Ask your administrator.");
  if (existing && now.getTime() - existing.createdAt.getTime() < RESEND_SECONDS * 1000) {
    throw new PublicError("A code was just sent. Wait a minute before asking for another.");
  }
  const used = await textsUsedThisMonth(prisma, tenantId, now);
  if (used >= settings.monthlyTextLimit) throw new PublicError("Your department has reached its monthly text limit.");

  const code = codeFactory();
  const codeHash = await bcrypt.hash(code, 8);
  const expiresAt = new Date(now.getTime() + CODE_MINUTES * 60_000);
  const data = { tenantId, phone, codeHash, attempts: 0, expiresAt, createdAt: now };
  await prisma.phoneVerification.upsert({ where: { userId }, create: { userId, ...data }, update: data });

  let result;
  try {
    result = await send({ to: phone, body: `Fire Ultimate code: ${code}. It expires in ${CODE_MINUTES} minutes.`, from: settings.smsFromNumber });
  } catch (error) {
    result = { ok: false, error: error?.message ?? "Send failed." };
  }
  if (!result.ok) {
    await prisma.phoneVerification.deleteMany({ where: { userId, tenantId } });
    throw new PublicError("We could not send the text. Check the number and try again.");
  }
  // The code itself is never saved in the outgoing list; this row only counts the text toward the monthly limit.
  await prisma.outboundMessage.create({
    data: {
      tenantId,
      userId,
      channel: "sms",
      toAddress: phone,
      subject: "Phone confirmation code",
      body: "(code not stored)",
      status: result.mode === "log" ? "logged" : "sent",
      sentAt: now,
    },
  });
  if (result.mode === "log" && messagingMode() === "log") {
    console.log(`[sms:log] confirmation code for ...${phone.slice(-4)}: ${code}`);
  }
  return { sent: true, expiresInMinutes: CODE_MINUTES };
}

export async function checkPhoneCode(prisma, { tenantId, userId, code }, { now = new Date() } = {}) {
  const row = await prisma.phoneVerification.findUnique({ where: { userId } });
  if (!row || row.tenantId !== tenantId) throw new PublicError("Ask for a new code first.");
  if (row.expiresAt.getTime() <= now.getTime()) {
    await prisma.phoneVerification.deleteMany({ where: { userId, tenantId } });
    throw new PublicError("That code expired. Ask for a new one.");
  }
  if (row.attempts >= MAX_TRIES) {
    await prisma.phoneVerification.deleteMany({ where: { userId, tenantId } });
    throw new PublicError("Too many wrong tries. Ask for a new code.");
  }
  const details = await prisma.personnelDetails.findUnique({ where: { userId } });
  if (!details || details.tenantId !== tenantId || details.phone !== row.phone) {
    await prisma.phoneVerification.deleteMany({ where: { userId, tenantId } });
    throw new PublicError("Your phone number changed. Ask for a new code.");
  }
  const good = await bcrypt.compare(String(code ?? "").trim(), row.codeHash);
  if (!good) {
    await prisma.phoneVerification.update({ where: { userId }, data: { attempts: { increment: 1 } } });
    throw new PublicError("That code is not right.");
  }
  await prisma.personnelDetails.update({ where: { userId }, data: { phoneVerifiedAt: now, smsDisabledAt: null } });
  await prisma.phoneVerification.deleteMany({ where: { userId, tenantId } });
  return { verified: true };
}
