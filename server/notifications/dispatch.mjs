/**
 * notifyEvent(): called after a save has committed. It never throws, so a notification problem cannot break a save.
 * Recipients = people in the rule's groups + people named on the rule (+ any direct recipients the caller names),
 * minus the person who caused it, minus anyone who cannot open that area. Every query is tenant-scoped.
 */
import { whoHasAccess } from "../auth/access.mjs";
import { DEFAULT_CHANNELS, NOTIFICATION_EVENT_BY_KEY } from "./events.mjs";
import { quietHoursResumeAt } from "./quietHours.mjs";

export async function applicableUserIds(prisma, tenantId, rule) {
  const targets = rule?.targets ?? [];
  const userIds = new Set(targets.map((target) => target.userId).filter(Boolean));
  const groupIds = targets.map((target) => target.groupId).filter(Boolean);
  if (groupIds.length > 0) {
    const members = await prisma.groupMember.findMany({
      where: { tenantId, groupId: { in: groupIds }, group: { tenantId, deletedAt: null } },
      select: { userId: true },
    });
    for (const member of members) userIds.add(member.userId);
  }
  return userIds;
}

export async function notifyEvent(prisma, input) {
  try {
    return await dispatch(prisma, input);
  } catch (error) {
    console.error("[notifications] could not send an alert:", error?.message ?? error);
    return { notified: 0 };
  }
}

async function dispatch(prisma, { tenantId, eventKey, actorUserId = "", title, body = "", linkPath = "", directUserIds = [], now = new Date() }) {
  const event = NOTIFICATION_EVENT_BY_KEY.get(eventKey);
  if (!tenantId || !event) return { notified: 0 };

  const rule = await prisma.notificationRule.findFirst({
    where: { tenantId, eventKey },
    include: { targets: true },
  });
  if (rule ? !rule.enabled : !event.defaultOn) return { notified: 0 };

  const wanted = event.directOnly ? new Set() : await applicableUserIds(prisma, tenantId, rule);
  for (const userId of directUserIds) if (userId) wanted.add(userId);
  if (actorUserId) wanted.delete(actorUserId);
  if (wanted.size === 0) return { notified: 0 };

  const access = await whoHasAccess(prisma, tenantId, event.permission);
  const allowed = new Set(access.filter((entry) => entry.hasAccess).map((entry) => entry.userId));
  const recipients = [...wanted].filter((userId) => allowed.has(userId));
  if (recipients.length === 0) return { notified: 0 };

  const [prefs, details, settings, messaging] = await Promise.all([
    prisma.notificationPreference.findMany({ where: { tenantId, eventKey, userId: { in: recipients } } }),
    prisma.personnelDetails.findMany({ where: { tenantId, userId: { in: recipients } }, select: { userId: true, email: true, phone: true, phoneVerifiedAt: true, smsDisabledAt: true } }),
    prisma.notificationSettings.findUnique({ where: { tenantId } }),
    prisma.tenantMessagingSettings.findUnique({ where: { tenantId } }),
  ]);
  const prefByUser = new Map(prefs.map((pref) => [pref.userId, pref]));
  const detailByUser = new Map(details.map((row) => [row.userId, row]));
  const emailByUser = new Map(details.map((row) => [row.userId, String(row.email ?? "").trim()]));
  const holdUntil = event.urgent || rule?.allowDuringQuietHours ? null : quietHoursResumeAt(settings, now);

  const inApp = [];
  const emails = [];
  const texts = [];
  for (const userId of recipients) {
    const pref = prefByUser.get(userId) ?? DEFAULT_CHANNELS;
    if (pref.inApp) inApp.push({ tenantId, userId, eventKey, title, body, linkPath, urgent: event.urgent });
    const address = emailByUser.get(userId);
    if (pref.email && address) {
      emails.push({
        tenantId,
        userId,
        channel: "email",
        toAddress: address,
        subject: title,
        body: linkPath ? `${body}\n\nOpen: ${linkPath}` : body,
        ...(holdUntil ? { nextAttemptAt: holdUntil } : {}),
      });
    }
    // Text only goes to people who confirmed their phone, have not opted out, in a department with texting set up.
    const person = detailByUser.get(userId);
    if (pref.sms && messaging?.smsFromNumber && person?.phone && person.phoneVerifiedAt && !person.smsDisabledAt) {
      texts.push({
        tenantId,
        userId,
        channel: "sms",
        toAddress: person.phone,
        subject: title,
        body: `${title}${body ? `: ${body}` : ""}`.slice(0, 300),
        ...(holdUntil ? { nextAttemptAt: holdUntil } : {}),
      });
    }
  }
  if (inApp.length > 0) await prisma.notification.createMany({ data: inApp });
  const outgoing = [...emails, ...texts];
  if (outgoing.length > 0) await prisma.outboundMessage.createMany({ data: outgoing });
  return { notified: recipients.length };
}
