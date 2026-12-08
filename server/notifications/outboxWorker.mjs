/**
 * Sends waiting email every 15 seconds. Claims rows with FOR UPDATE SKIP LOCKED so two servers never send the same one.
 * A claimed row is pushed 5 minutes ahead and counted as a try; after 3 tries it is marked failed.
 */
import { sendEmail } from "./emailProvider.mjs";

const MAX_TRIES = 3;
const BATCH = 20;

export async function processOutboxOnce(prisma, { send = sendEmail, now = new Date() } = {}) {
  const claimed = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`
      SELECT "id" FROM "OutboundMessage"
      WHERE "status" = 'pending' AND "channel" = 'email' AND "nextAttemptAt" <= ${now}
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
      result = await send({ to: message.toAddress, subject: message.subject, body: message.body });
    } catch (error) {
      result = { ok: false, error: error?.message ?? "Send failed." };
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
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await processOutboxOnce(prisma);
    } catch (error) {
      console.error("[notifications] outbox run failed:", error?.message ?? error);
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
