/** Monthly text count per department. Months run on the UTC calendar; each text sent or logged counts once. */
export function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export function monthKey(now = new Date()) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function textsUsedThisMonth(prisma, tenantId, now = new Date()) {
  return prisma.outboundMessage.count({
    where: { tenantId, channel: "sms", status: { in: ["sent", "logged"] }, sentAt: { gte: monthStart(now) } },
  });
}
