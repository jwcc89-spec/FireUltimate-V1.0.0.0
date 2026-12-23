/**
 * Notifications (Stage 7): the bell, each person's channel choices, and the admin rules.
 * Every query is tenant-scoped. Rules, quiet hours and the outbox need notifications.manage (see permissionForRequest).
 */
import { resolveAccess } from "../auth/access.mjs";
import { withoutHiddenSuperadmins } from "../auth/permissions.mjs";
import { PublicError } from "../http/publicError.mjs";
import { DEFAULT_CHANNELS, NOTIFICATION_EVENTS, NOTIFICATION_EVENT_BY_KEY } from "../notifications/events.mjs";
import { applicableUserIds } from "../notifications/dispatch.mjs";
import { isHhmm } from "../notifications/quietHours.mjs";
import { textsUsedThisMonth } from "../notifications/textLimit.mjs";
import { actorOf, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

function userIdOf(request) {
  return String(request.auth?.userId ?? "").trim();
}

function serializeNotification(row) {
  return {
    id: row.id,
    eventKey: row.eventKey,
    title: row.title,
    body: row.body,
    linkPath: row.linkPath,
    urgent: row.urgent,
    read: Boolean(row.readAt),
    createdAt: row.createdAt.toISOString(),
  };
}

function idList(value, max = 200) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((entry) => text(entry, 60)).filter(Boolean))].slice(0, max);
}

export function register(app, prisma) {
  app.get("/api/notifications", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const userId = userIdOf(request);
      const [rows, unread] = await Promise.all([
        prisma.notification.findMany({ where: { tenantId, userId }, orderBy: { createdAt: "desc" }, take: 100 }),
        prisma.notification.count({ where: { tenantId, userId, readAt: null } }),
      ]);
      response.json({ ok: true, data: { unread, items: rows.map(serializeNotification) } });
    } catch (error) {
      sendError(response, error, "Could not load notifications.");
    }
  });

  app.post("/api/notifications/read", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const userId = userIdOf(request);
      const ids = idList(request.body?.ids);
      await prisma.notification.updateMany({
        where: { tenantId, userId, readAt: null, ...(request.body?.all === true ? {} : { id: { in: ids } }) },
        data: { readAt: new Date() },
      });
      response.json({ ok: true, data: { done: true } });
    } catch (error) {
      sendError(response, error, "Could not mark notifications read.");
    }
  });

  app.get("/api/notifications/preferences", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const userId = userIdOf(request);
      const access = await resolveAccess(prisma, request);
      const [rules, prefs, messaging, mine] = await Promise.all([
        prisma.notificationRule.findMany({ where: { tenantId }, include: { targets: true } }),
        prisma.notificationPreference.findMany({ where: { tenantId, userId } }),
        prisma.tenantMessagingSettings.findUnique({ where: { tenantId } }),
        prisma.personnelDetails.findFirst({ where: { tenantId, userId }, select: { phone: true, phoneVerifiedAt: true, smsDisabledAt: true } }),
      ]);
      const ruleByKey = new Map(rules.map((rule) => [rule.eventKey, rule]));
      const prefByKey = new Map(prefs.map((pref) => [pref.eventKey, pref]));
      const items = [];
      for (const event of NOTIFICATION_EVENTS.filter((entry) => entry.live)) {
        if (!access.grants[event.permission]) continue;
        const rule = ruleByKey.get(event.key);
        if (rule ? !rule.enabled : !event.defaultOn) continue;
        const targeted = rule ? (await applicableUserIds(prisma, tenantId, rule)).has(userId) : false;
        if (!targeted && !event.defaultOn) continue;
        const pref = prefByKey.get(event.key) ?? DEFAULT_CHANNELS;
        items.push({
          eventKey: event.key,
          label: event.label,
          description: event.description,
          urgent: event.urgent,
          inApp: pref.inApp,
          email: pref.email,
          sms: pref.sms === true,
        });
      }
      const phoneConfirmed = Boolean(mine?.phone && mine.phoneVerifiedAt);
      response.json({
        ok: true,
        data: {
          items,
          text: {
            departmentEnabled: Boolean(messaging?.smsFromNumber),
            hasPhone: Boolean(mine?.phone),
            phoneConfirmed,
            optedOut: Boolean(mine?.smsDisabledAt),
          },
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load your notification settings.");
    }
  });

  app.put("/api/notifications/preferences", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const userId = userIdOf(request);
      const body = request.body ?? {};
      const eventKey = text(body.eventKey, 80);
      if (!NOTIFICATION_EVENT_BY_KEY.get(eventKey)?.live) throw new PublicError("That alert does not exist.");
      // The choice is saved as asked. Delivery still needs a confirmed phone and a department number (see dispatch.mjs).
      const data = { inApp: body.inApp !== false, email: body.email !== false, sms: body.sms !== false };
      await prisma.notificationPreference.upsert({
        where: { tenantId_userId_eventKey: { tenantId, userId, eventKey } },
        create: { tenantId, userId, eventKey, ...data },
        update: data,
      });
      response.json({ ok: true, data: { eventKey, ...data } });
    } catch (error) {
      sendError(response, error, "Could not save your notification settings.");
    }
  });

  app.get("/api/notifications/rules", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const [rules, groups, users, settings, messaging, textsUsed, department] = await Promise.all([
        prisma.notificationRule.findMany({ where: { tenantId }, include: { targets: true } }),
        prisma.group.findMany({ where: { tenantId, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        prisma.user
          .findMany({ where: { tenantId }, select: { id: true, username: true, role: true }, orderBy: { username: "asc" } })
          .then((rows) => withoutHiddenSuperadmins(rows, request.auth?.role)),
        prisma.notificationSettings.findUnique({ where: { tenantId } }),
        prisma.tenantMessagingSettings.findUnique({ where: { tenantId } }),
        textsUsedThisMonth(prisma, tenantId),
        prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } }),
      ]);
      const names = department?.payloadJson?.userFullNames;
      const fullNameOf = (username) => {
        const raw = names && typeof names === "object" ? names[username] ?? names[username.toLowerCase()] : "";
        return text(raw, 200) || username;
      };
      const ruleByKey = new Map(rules.map((rule) => [rule.eventKey, rule]));
      const events = NOTIFICATION_EVENTS.map((event) => {
        const rule = ruleByKey.get(event.key);
        return {
          eventKey: event.key,
          section: event.section,
          live: event.live,
          label: event.label,
          description: event.description,
          urgent: event.urgent,
          directOnly: Boolean(event.directOnly),
          enabled: rule ? rule.enabled : event.defaultOn,
          allowDuringQuietHours: rule?.allowDuringQuietHours ?? false,
          groupIds: (rule?.targets ?? []).map((target) => target.groupId).filter(Boolean),
          userIds: (rule?.targets ?? []).map((target) => target.userId).filter(Boolean),
        };
      });
      response.json({
        ok: true,
        data: {
          events,
          groups,
          people: users
            .map((user) => ({ userId: user.id, username: user.username, fullName: fullNameOf(user.username) }))
            .sort((left, right) => left.fullName.localeCompare(right.fullName, undefined, { sensitivity: "base" })),
          settings: {
            quietHoursOn: settings?.quietHoursOn ?? false,
            quietHoursStart: settings?.quietHoursStart ?? "22:00",
            quietHoursEnd: settings?.quietHoursEnd ?? "06:00",
            timeZone: settings?.timeZone ?? "America/Chicago",
          },
          texts: {
            enabled: Boolean(messaging?.smsFromNumber),
            usedThisMonth: textsUsed,
            monthlyLimit: messaging?.monthlyTextLimit ?? 0,
          },
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load notification rules.");
    }
  });

  app.put("/api/notifications/rules/:eventKey", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const eventKey = text(request.params.eventKey, 80);
      if (!NOTIFICATION_EVENT_BY_KEY.get(eventKey)?.live) throw new PublicError("That alert does not exist.");
      const body = request.body ?? {};
      const actor = actorOf(request);
      const groupIds = idList(body.groupIds);
      const userIds = idList(body.userIds);
      if (groupIds.length > 0) {
        const found = await prisma.group.count({ where: { tenantId, deletedAt: null, id: { in: groupIds } } });
        if (found !== groupIds.length) throw new PublicError("One of those groups was not found.");
      }
      if (userIds.length > 0) {
        const found = await prisma.user.count({ where: { tenantId, id: { in: userIds } } });
        if (found !== userIds.length) throw new PublicError("One of those people was not found.");
      }
      const data = { enabled: body.enabled === true, allowDuringQuietHours: body.allowDuringQuietHours === true, updatedBy: actor };
      await prisma.$transaction(async (tx) => {
        const rule = await tx.notificationRule.upsert({
          where: { tenantId_eventKey: { tenantId, eventKey } },
          create: { tenantId, eventKey, createdBy: actor, ...data },
          update: data,
        });
        await tx.notificationRuleTarget.deleteMany({ where: { tenantId, ruleId: rule.id } });
        const targets = [
          ...groupIds.map((groupId) => ({ tenantId, ruleId: rule.id, groupId })),
          ...userIds.map((userId) => ({ tenantId, ruleId: rule.id, userId })),
        ];
        if (targets.length > 0) await tx.notificationRuleTarget.createMany({ data: targets });
      });
      response.json({ ok: true, data: { eventKey, enabled: data.enabled, allowDuringQuietHours: data.allowDuringQuietHours, groupIds, userIds } });
    } catch (error) {
      sendError(response, error, "Could not save the notification rule.");
    }
  });

  app.put("/api/notifications/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const start = text(body.quietHoursStart, 5);
      const end = text(body.quietHoursEnd, 5);
      if (!isHhmm(start) || !isHhmm(end)) throw new PublicError("Enter quiet hours as 24-hour times, like 22:00 and 06:00.");
      const timeZone = text(body.timeZone, 60) || "America/Chicago";
      try {
        new Intl.DateTimeFormat("en-GB", { timeZone });
      } catch {
        throw new PublicError("That time zone is not recognized.");
      }
      const data = { quietHoursOn: body.quietHoursOn === true, quietHoursStart: start, quietHoursEnd: end, timeZone, updatedBy: actorOf(request) };
      await prisma.notificationSettings.upsert({ where: { tenantId }, create: { tenantId, ...data }, update: data });
      response.json({ ok: true, data: { quietHoursOn: data.quietHoursOn, quietHoursStart: start, quietHoursEnd: end, timeZone } });
    } catch (error) {
      sendError(response, error, "Could not save quiet hours.");
    }
  });

  app.get("/api/notifications/outbox", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const rows = await prisma.outboundMessage.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 50 });
      response.json({
        ok: true,
        data: {
          items: rows.map((row) => ({
            id: row.id,
            channel: row.channel,
            toAddress: row.toAddress,
            subject: row.subject,
            status: row.status,
            attempts: row.attempts,
            lastError: row.lastError,
            createdAt: row.createdAt.toISOString(),
          })),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load the outgoing message list.");
    }
  });
}
