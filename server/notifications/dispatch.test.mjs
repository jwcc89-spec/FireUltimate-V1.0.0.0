import assert from "node:assert/strict";
import test from "node:test";
import { notifyEvent } from "./dispatch.mjs";
import { quietHoursResumeAt } from "./quietHours.mjs";
import { processOutboxOnce } from "./outboxWorker.mjs";

function fakePrisma({ rule, settings = null, prefs = [] } = {}) {
  const created = { notifications: [], outbound: [] };
  const users = [
    { id: "u1", username: "actor", role: "admin" },
    { id: "u2", username: "tim", role: "user" },
    { id: "u3", username: "pat", role: "user" },
    { id: "u4", username: "other", role: "user" },
  ];
  return {
    created,
    notificationRule: { findFirst: async ({ where }) => (where.tenantId === "t1" ? rule ?? null : null) },
    groupMember: {
      findMany: async ({ where }) => {
        assert.equal(where.tenantId, "t1");
        return where.groupId?.in?.includes("g1") ? [{ userId: "u1" }, { userId: "u2" }, { userId: "u3" }] : [];
      },
    },
    rolePermission: { findUnique: async () => null },
    user: { findMany: async () => users },
    group: { findMany: async () => [] },
    accessGrant: { findMany: async () => [] },
    notificationPreference: { findMany: async () => prefs },
    personnelDetails: {
      findMany: async () => [
        { userId: "u2", email: "tim@example.com" },
        { userId: "u3", email: "" },
      ],
    },
    notificationSettings: { findUnique: async () => settings },
    notification: { createMany: async ({ data }) => created.notifications.push(...data) },
    outboundMessage: { createMany: async ({ data }) => created.outbound.push(...data) },
  };
}

const input = { tenantId: "t1", eventKey: "maintenance.created", actorUserId: "u1", title: "New", body: "Body", linkPath: "/x" };

test("a rule sends to group members except the actor, with in-app and email on by default", async () => {
  const prisma = fakePrisma({ rule: { enabled: true, allowDuringQuietHours: false, targets: [{ groupId: "g1" }] } });
  const result = await notifyEvent(prisma, input);
  assert.equal(result.notified, 2);
  assert.deepEqual(prisma.created.notifications.map((row) => row.userId).sort(), ["u2", "u3"]);
  assert.deepEqual(prisma.created.outbound.map((row) => row.toAddress), ["tim@example.com"]);
});

test("no rule means no alert for a group-targeted event", async () => {
  const prisma = fakePrisma({ rule: null });
  assert.equal((await notifyEvent(prisma, input)).notified, 0);
  assert.equal(prisma.created.notifications.length, 0);
});

test("a person who turned email off gets only the bell", async () => {
  const prisma = fakePrisma({
    rule: { enabled: true, allowDuringQuietHours: false, targets: [{ groupId: "g1" }] },
    prefs: [{ userId: "u2", inApp: true, email: false, sms: false }],
  });
  await notifyEvent(prisma, input);
  assert.equal(prisma.created.outbound.length, 0);
  assert.equal(prisma.created.notifications.length, 2);
});

test("assigned alert goes only to the assigned person, even with no rule", async () => {
  const prisma = fakePrisma({ rule: null });
  const result = await notifyEvent(prisma, { ...input, eventKey: "maintenance.assigned", directUserIds: ["u4"] });
  assert.equal(result.notified, 1);
  assert.equal(prisma.created.notifications[0].userId, "u4");
});

test("quiet hours hold email but urgent alerts go right away", async () => {
  const settings = { quietHoursOn: true, quietHoursStart: "22:00", quietHoursEnd: "06:00", timeZone: "UTC" };
  const rule = { enabled: true, allowDuringQuietHours: false, targets: [{ groupId: "g1" }] };
  const night = new Date("2026-12-08T23:30:00Z");
  const held = fakePrisma({ rule, settings });
  await notifyEvent(held, { ...input, now: night });
  assert.ok(held.created.outbound[0].nextAttemptAt > night);
  const urgent = fakePrisma({ rule, settings });
  await notifyEvent(urgent, { ...input, eventKey: "maintenance.outOfService", now: night });
  assert.equal(urgent.created.outbound[0].nextAttemptAt, undefined);
});

test("a failing database never throws out of notifyEvent", async () => {
  const prisma = { notificationRule: { findFirst: async () => { throw new Error("down"); } } };
  assert.deepEqual(await notifyEvent(prisma, input), { notified: 0 });
});

test("quiet hours resume at the end time across midnight", () => {
  const settings = { quietHoursOn: true, quietHoursStart: "22:00", quietHoursEnd: "06:00", timeZone: "UTC" };
  assert.equal(quietHoursResumeAt(settings, new Date("2026-12-08T12:00:00Z")), null);
  assert.equal(quietHoursResumeAt(settings, new Date("2026-12-08T23:00:00Z")).toISOString(), "2026-12-09T06:00:00.000Z");
});

test("outbox marks sent mail, retries failures, and gives up after 3 tries", async () => {
  const rows = [
    { id: "a", status: "pending", attempts: 1, toAddress: "a@x.com", subject: "s", body: "b" },
    { id: "b", status: "pending", attempts: 3, toAddress: "b@x.com", subject: "s", body: "b" },
  ];
  const updates = {};
  const prisma = {
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => rows.map((row) => ({ id: row.id })),
        outboundMessage: { updateMany: async () => {}, findMany: async () => rows },
      }),
    outboundMessage: { update: async ({ where, data }) => { updates[where.id] = data; } },
  };
  await processOutboxOnce(prisma, { send: async ({ to }) => (to === "a@x.com" ? { ok: true, mode: "log" } : { ok: false, error: "boom" }) });
  assert.equal(updates.a.status, "logged");
  assert.equal(updates.b.status, "failed");
});
