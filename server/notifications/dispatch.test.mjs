import assert from "node:assert/strict";
import test from "node:test";
import { notifyEvent } from "./dispatch.mjs";
import { quietHoursResumeAt } from "./quietHours.mjs";
import { processOutboxOnce } from "./outboxWorker.mjs";
import { sendSms } from "./smsProvider.mjs";

function fakePrisma({ rule, settings = null, prefs = [], messaging = null, people = null } = {}) {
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
      findMany: async () =>
        people ?? [
          { userId: "u2", email: "tim@example.com" },
          { userId: "u3", email: "" },
        ],
    },
    notificationSettings: { findUnique: async () => settings },
    tenantMessagingSettings: { findUnique: async () => messaging },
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

const textRule = { enabled: true, allowDuringQuietHours: false, targets: [{ groupId: "g1" }] };
const textPeople = [
  { userId: "u2", email: "", phone: "+18155550142", phoneVerifiedAt: new Date(), smsDisabledAt: null },
  { userId: "u3", email: "", phone: "+18155550143", phoneVerifiedAt: null, smsDisabledAt: null },
];
const textPrefs = [
  { userId: "u2", inApp: true, email: false, sms: true },
  { userId: "u3", inApp: true, email: false, sms: true },
];

test("texts go only to people with a confirmed phone, in a department with texting set up", async () => {
  const on = fakePrisma({ rule: textRule, prefs: textPrefs, people: textPeople, messaging: { smsFromNumber: "+18155550100" } });
  await notifyEvent(on, input);
  assert.deepEqual(on.created.outbound.map((row) => [row.channel, row.toAddress]), [["sms", "+18155550142"]]);
  const off = fakePrisma({ rule: textRule, prefs: textPrefs, people: textPeople, messaging: null });
  await notifyEvent(off, input);
  assert.equal(off.created.outbound.length, 0);
  const optedOut = fakePrisma({
    rule: textRule,
    prefs: textPrefs,
    people: [{ ...textPeople[0], smsDisabledAt: new Date() }],
    messaging: { smsFromNumber: "+18155550100" },
  });
  await notifyEvent(optedOut, input);
  assert.equal(optedOut.created.outbound.length, 0);
});

test("quiet hours hold texts too", async () => {
  const settings = { quietHoursOn: true, quietHoursStart: "22:00", quietHoursEnd: "06:00", timeZone: "UTC" };
  const night = new Date("2026-12-08T23:30:00Z");
  const held = fakePrisma({ rule: textRule, settings, prefs: textPrefs, people: textPeople, messaging: { smsFromNumber: "+18155550100" } });
  await notifyEvent(held, { ...input, now: night });
  assert.ok(held.created.outbound[0].nextAttemptAt > night);
});

function outboxPrisma(rows, { settings, used = 0 } = {}) {
  const updates = {};
  const warnings = [];
  const personUpdates = [];
  return {
    updates,
    warnings,
    personUpdates,
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => rows.map((row) => ({ id: row.id })),
        outboundMessage: { updateMany: async () => {}, findMany: async () => rows },
      }),
    outboundMessage: {
      update: async ({ where, data }) => { updates[where.id] = data; },
      count: async () => used,
    },
    tenantMessagingSettings: {
      findUnique: async () => settings,
      update: async ({ data }) => { Object.assign(settings, data); },
    },
    personnelDetails: { updateMany: async (args) => { personUpdates.push(args); } },
    notification: { createMany: async ({ data }) => warnings.push(...data) },
    rolePermission: { findUnique: async () => null },
    user: { findMany: async () => [{ id: "admin1", username: "admin", role: "admin" }] },
    group: { findMany: async () => [] },
    accessGrant: { findMany: async () => [] },
    groupMember: { findMany: async () => [] },
  };
}

const smsRow = { id: "s1", tenantId: "t1", userId: "u2", channel: "sms", status: "pending", attempts: 1, toAddress: "+18155550142", subject: "s", body: "b" };

test("outbox sends a text from the department number", async () => {
  const prisma = outboxPrisma([smsRow], { settings: { smsFromNumber: "+18155550100", monthlyTextLimit: 5, limitWarnedMonth: "" } });
  let seen;
  await processOutboxOnce(prisma, { sendText: async (args) => { seen = args; return { ok: true, mode: "live" }; } });
  assert.equal(prisma.updates.s1.status, "sent");
  assert.equal(seen.from, "+18155550100");
});

test("at the monthly limit texts are skipped and admins are warned once", async () => {
  const settings = { smsFromNumber: "+18155550100", monthlyTextLimit: 5, limitWarnedMonth: "" };
  const prisma = outboxPrisma([smsRow, { ...smsRow, id: "s2" }], { settings, used: 5 });
  let sends = 0;
  await processOutboxOnce(prisma, { sendText: async () => { sends += 1; return { ok: true }; }, now: new Date("2026-12-09T12:00:00Z") });
  assert.equal(sends, 0);
  assert.equal(prisma.updates.s1.status, "skipped");
  assert.equal(prisma.updates.s2.status, "skipped");
  assert.equal(prisma.warnings.length, 1);
  assert.equal(settings.limitWarnedMonth, "2026-12");
});

test("error 21610 turns texting off for that person and is not retried", async () => {
  const prisma = outboxPrisma([smsRow], { settings: { smsFromNumber: "+18155550100", monthlyTextLimit: 5, limitWarnedMonth: "" } });
  await processOutboxOnce(prisma, { sendText: async () => ({ ok: false, code: 21610, error: "x" }) });
  assert.equal(prisma.updates.s1.status, "failed");
  assert.equal(prisma.personUpdates.length, 1);
  assert.equal(prisma.personUpdates[0].where.tenantId, "t1");
});

test("smsProvider logs by default and reports Twilio error codes when live", async () => {
  assert.deepEqual(await sendSms({ to: "+1", body: "x" }, { env: {} }), { ok: true, mode: "log" });
  const env = { MESSAGING_MODE: "live", TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t", TWILIO_MESSAGING_SERVICE_SID: "MG1" };
  const result = await sendSms({ to: "+1", body: "x", from: "+2" }, { env, fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ code: 21610 }) }) });
  assert.equal(result.code, 21610);
});
