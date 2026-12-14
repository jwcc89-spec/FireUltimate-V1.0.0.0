/**
 * Sends waiting email every 15 seconds. Claims rows with FOR UPDATE SKIP LOCKED so two servers never send the same one.
 * A claimed row is pushed 5 minutes ahead and counted as a try; after 3 tries it is marked failed.
 */
import { whoHasAccess } from "../auth/access.mjs";
import { sendEmail } from "./emailProvider.mjs";
import { SMS_OPTED_OUT_CODE, sendSms } from "./smsProvider.mjs";
import { scanPmDue } from "./pmDueScan.mjs";
import { monthKey, textsUsedThisMonth } from "./textLimit.mjs";

const MAX_TRIES = 3;
const BATCH = 20;

/**
 * Before a text goes out: is texting set up, and is the department under its monthly limit?
 * At the limit the text is skipped, and the admins get one in-app warning per month.
 */
async function textAllowed(prisma, message, now) {
  const settings = await prisma.tenantMessagingSettings.findUnique({ where: { tenantId: message.tenantId } });
  if (!settings?.smsFromNumber) return { ok: false, reason: "Texting is not set up for this department.", from: "" };
  const used = await textsUsedThisMonth(prisma, message.tenantId, now);
  if (used < settings.monthlyTextLimit) return { ok: true, from: settings.smsFromNumber };
  const month = monthKey(now);
  if (settings.limitWarnedMonth !== month) {
    await prisma.tenantMessagingSettings.update({ where: { tenantId: message.tenantId }, data: { limitWarnedMonth: month } });
    try {
      const access = await whoHasAccess(prisma, message.tenantId, "notifications.manage");
      const rows = access
        .filter((entry) => entry.hasAccess)
        .map((entry) => ({
          tenantId: message.tenantId,
          userId: entry.userId,
          eventKey: "messaging.textLimit",
          title: "Monthly text limit reached",
          body: `Your department used all ${settings.monthlyTextLimit} texts for this month. Texts are paused until next month; in-app and email alerts continue.`,
          linkPath: "/admin-functions/notifications",
          urgent: true,
        }));
      if (rows.length > 0) await prisma.notification.createMany({ data: rows });
    } catch (error) {
      console.error("[notifications] could not warn about the text limit:", error?.message ?? error);
    }
  }
  return { ok: false, reason: "Monthly text limit reached.", from: settings.smsFromNumber };
}

export async function processOutboxOnce(prisma, { send = sendEmail, sendText = sendSms, now = new Date() } = {}) {
  const claimed = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`
      SELECT "id" FROM "OutboundMessage"
      WHERE "status" = 'pending' AND "channel" IN ('email', 'sms') AND "nextAttemptAt" <= ${now}
      ORDER BY "nextAttemptAt" ASC
      LIMIT ${BATCH}
      FOR UPDATE SKIP LOCKED`;
    const ids = rows.map((row) => row.id);
    if (ids.length === 0) return [];
    await tx.outboundMessage.updateMany({
      where: { id: { in: ids } },
      data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + 5 * 60_000) },
    });
    return tx.outboundMessage.findMany({ where: { id: { in: ids } } });
  });

  let sent = 0;
  for (const message of claimed) {
    let result;
    try {
      if (message.channel === "sms") {
        const gate = await textAllowed(prisma, message, now);
        if (!gate.ok) {
          await prisma.outboundMessage.update({ where: { id: message.id }, data: { status: "skipped", lastError: gate.reason } });
          continue;
        }
        result = await sendText({ to: message.toAddress, body: message.body, from: gate.from });
      } else {
        result = await send({ to: message.toAddress, subject: message.subject, body: message.body });
      }
    } catch (error) {
      result = { ok: false, error: error?.message ?? "Send failed." };
    }
    if (!result.ok && result.code === SMS_OPTED_OUT_CODE) {
      // The person replied STOP. Turn texting off for them and do not retry.
      await prisma.outboundMessage.update({
        where: { id: message.id },
        data: { status: "failed", lastError: "This person opted out of texts." },
      });
      if (message.userId) {
        await prisma.personnelDetails.updateMany({
          where: { tenantId: message.tenantId, userId: message.userId },
          data: { smsDisabledAt: new Date() },
        });
      }
      continue;
    }
    if (result.ok) {
      await prisma.outboundMessage.update({
        where: { id: message.id },
        data: { status: result.mode === "log" ? "logged" : "sent", sentAt: new Date(), lastError: "" },
      });
      sent += 1;
    } else {
      await prisma.outboundMessage.update({
        where: { id: message.id },
        data: {
          status: message.attempts >= MAX_TRIES ? "failed" : "pending",
          lastError: String(result.error ?? "Send failed.").slice(0, 300),
          nextAttemptAt: new Date(Date.now() + message.attempts * 60_000),
        },
      });
    }
  }
  return { claimed: claimed.length, sent };
}

export function startOutboxWorker(prisma, { intervalMs = 15_000 } = {}) {
  let running = false;
  let lastPmScan = 0;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await processOutboxOnce(prisma);
      if (Date.now() - lastPmScan >= 60 * 60_000) {
        lastPmScan = Date.now();
        await scanPmDue(prisma);
      }
    } catch (error) {
      console.error("[notifications] outbox run failed:", error?.message ?? error);
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
