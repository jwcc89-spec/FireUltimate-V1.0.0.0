import assert from "node:assert/strict";
import test from "node:test";
import {
  notifyChecklistSubmitted,
  notifyIncidentCreated,
  notifyInspectionSubmitted,
  notifyPoliciesAssigned,
  notifyTradeSaved,
  tradeAlertMiddleware,
} from "./moduleAlerts.mjs";
import { scanPmDue } from "./pmDueScan.mjs";

/** Everyone is an admin so access checks pass; the group rule (if any) names group g1 = u1, u2, u3. */
function fakePrisma({ rule = null, schedules = [], existingNotifications = [] } = {}) {
  const created = [];
  const users = [
    { id: "u1", username: "actor", role: "admin" },
    { id: "u2", username: "tim", role: "admin" },
    { id: "u3", username: "pat", role: "admin" },
  ];
  return {
    created,
    notificationRule: { findFirst: async ({ where }) => (where.tenantId === "t1" ? rule : null) },
    groupMember: {
      findMany: async ({ where }) => {
        assert.equal(where.tenantId, "t1");
        return [{ userId: "u1" }, { userId: "u2" }, { userId: "u3" }];
      },
    },
    rolePermission: { findUnique: async () => null },
    user: {
      findMany: async ({ where }) => {
        assert.equal(where.tenantId, "t1");
        return users;
      },
    },
    group: { findMany: async () => [] },
    accessGrant: { findMany: async () => [] },
    departmentDetails: { findUnique: async () => ({ payloadJson: {} }) },
    notificationPreference: { findMany: async () => [] },
    personnelDetails: { findMany: async () => [] },
    notificationSettings: { findUnique: async () => null },
    tenantMessagingSettings: { findUnique: async () => null },
    notification: {
      createMany: async ({ data }) => created.push(...data),
      findFirst: async ({ where }) => existingNotifications.find((row) => row.linkPath === where.linkPath && row.tenantId === where.tenantId) ?? null,
    },
    outboundMessage: { createMany: async () => {} },
    pmSchedule: { findMany: async () => schedules },
  };
}

const groupRule = { enabled: true, allowDuringQuietHours: false, targets: [{ groupId: "g1" }] };
const request = { tenant: { id: "t1" }, auth: { userId: "u1", username: "actor" } };

test("a submitted inspection with failed items alerts the rule's people, not the submitter", async () => {
  const prisma = fakePrisma({ rule: groupRule });
  await notifyInspectionSubmitted(prisma, request, {
    after: { status: "Submitted", repairCount: 2, subjectRef: "Engine 1", submissionNumber: "INS-1", completedByName: "Sam" },
  });
  assert.deepEqual(prisma.created.map((row) => row.userId).sort(), ["u2", "u3"]);
  assert.equal(prisma.created[0].eventKey, "inspection.deficiency");
});

test("clean or draft inspections send nothing", async () => {
  const prisma = fakePrisma({ rule: groupRule });
  await notifyInspectionSubmitted(prisma, request, { after: { status: "Submitted", repairCount: 0 } });
  await notifyInspectionSubmitted(prisma, request, { after: { status: "Draft", repairCount: 3 } });
  await notifyInspectionSubmitted(prisma, request, { before: { status: "Submitted" }, after: { status: "Submitted", repairCount: 3 } });
  assert.equal(prisma.created.length, 0);
});

test("only a Flagged checklist alerts", async () => {
  const prisma = fakePrisma({ rule: groupRule });
  await notifyChecklistSubmitted(prisma, request, { after: { status: "Submitted", repairCount: 0 } });
  assert.equal(prisma.created.length, 0);
  await notifyChecklistSubmitted(prisma, request, {
    after: { status: "Flagged", repairCount: 1, completedByName: "Sam", detailsJson: { templateName: "EMS Daily", targetLabel: "Medic 1" } },
  });
  assert.equal(prisma.created.length, 2);
  assert.match(prisma.created[0].title, /EMS Daily - Medic 1/);
});

test("assigning to everyone reaches this department's people, minus the assigner, with no rule needed", async () => {
  const prisma = fakePrisma();
  await notifyPoliciesAssigned(prisma, request, { policies: [{ kind: "dtb", title: "Hose Loads" }], userIds: [""] });
  assert.deepEqual(prisma.created.map((row) => row.userId).sort(), ["u2", "u3"]);
  assert.equal(prisma.created[0].linkPath, "/policies/dtbs");
});

test("a new incident alert is urgent", async () => {
  const prisma = fakePrisma({ rule: groupRule });
  await notifyIncidentCreated(prisma, { tenantId: "t1", incident: { incidentNumber: "26-100", address: "1 Main St", incidentType: "Fire" } });
  assert.equal(prisma.created.length, 3);
  assert.equal(prisma.created[0].urgent, true);
});

const trade = {
  requesterUsername: "actor",
  requesterName: "Alex Actor",
  counterpartUsername: "tim",
  counterpartName: "Tim T",
  tradeDate: "2026-12-20",
  startTime: "08:00",
  endTime: "18:00",
  status: "requested",
};

test("a trade request alerts only the counterpart", async () => {
  const prisma = fakePrisma();
  await notifyTradeSaved(prisma, request, { action: "", trade });
  assert.deepEqual(prisma.created.map((row) => [row.userId, row.eventKey]), [["u2", "trade.requested"]]);
  assert.match(prisma.created[0].body, /08:00-18:00/);
});

test("accepting a trade that needs an admin alerts the approvers; a final answer alerts the requester", async () => {
  const prisma = fakePrisma({ rule: groupRule });
  await notifyTradeSaved(prisma, { ...request, auth: { userId: "u2", username: "tim" } }, { action: "accept", trade: { ...trade, status: "awaiting_admin" } });
  assert.ok(prisma.created.every((row) => row.eventKey === "trade.needsApproval"));
  assert.deepEqual(prisma.created.map((row) => row.userId).sort(), ["u1", "u3"]);
  prisma.created.length = 0;
  await notifyTradeSaved(prisma, { ...request, auth: { userId: "u2", username: "tim" } }, { action: "deny", trade: { ...trade, status: "denied" } });
  assert.deepEqual(prisma.created.map((row) => [row.userId, row.eventKey]), [["u1", "trade.decided"]]);
  assert.match(prisma.created[0].title, /denied/);
});

test("the trade middleware alerts only after a successful answer and keeps the response unchanged", async () => {
  const prisma = fakePrisma();
  const sent = [];
  const response = { statusCode: 200, json: (payload) => sent.push(payload) };
  tradeAlertMiddleware(prisma)({ ...request, method: "POST", body: {} }, response, () => {});
  response.json({ ok: false, message: "no" });
  response.json({ ok: true, trade });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sent.length, 2);
  assert.equal(prisma.created.length, 1);
});

test("PM scan alerts once per schedule and due date, and skips ones already told", async () => {
  const now = new Date("2026-12-09T12:00:00Z");
  const schedules = [
    { id: "s1", tenantId: "t1", name: "Oil change", assetRef: "E1", assetKind: "apparatus", nextDueAt: new Date("2026-12-12T00:00:00Z") },
    { id: "s2", tenantId: "t1", name: "Pump test", assetRef: "E2", assetKind: "apparatus", nextDueAt: new Date("2026-12-01T00:00:00Z") },
  ];
  const first = fakePrisma({ rule: groupRule, schedules });
  await scanPmDue(first, { now });
  assert.equal(first.created.length, 6);
  assert.ok(first.created.some((row) => row.title.startsWith("PM overdue")));
  const again = fakePrisma({
    rule: groupRule,
    schedules,
    existingNotifications: first.created.map((row) => ({ tenantId: "t1", linkPath: row.linkPath })),
  });
  await scanPmDue(again, { now });
  assert.equal(again.created.length, 0);
});
