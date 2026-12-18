import assert from "node:assert/strict";
import test from "node:test";
import { notifyMaintenanceSaved } from "./maintenanceAlerts.mjs";

function fakePrisma({ names, users }) {
  const created = { notifications: [] };
  return {
    created,
    names,
    user: {
      findMany: async ({ where }) => users.filter((user) => user.tenantId === where.tenantId),
      findFirst: async ({ where }) =>
        users.find((user) => user.id === where.id && user.tenantId === where.tenantId) ?? null,
    },
    departmentDetails: {
      findUnique: async ({ where }) => ({ payloadJson: { userFullNames: names[where.tenantId] ?? {} } }),
    },
    notificationRule: { findFirst: async () => null },
    rolePermission: { findUnique: async () => null },
    group: { findMany: async () => [] },
    groupMember: { findMany: async () => [] },
    accessGrant: { findMany: async () => [] },
    notificationPreference: { findMany: async () => [] },
    personnelDetails: { findMany: async () => [] },
    notificationSettings: { findUnique: async () => null },
    tenantMessagingSettings: { findUnique: async () => null },
    notification: {
      createMany: async ({ data }) => {
        created.notifications.push(...data);
      },
    },
    outboundMessage: { createMany: async () => ({ count: 0 }) },
  };
}

const users = [
  { id: "actor", tenantId: "t1", username: "chief", role: "admin" },
  { id: "tim-a", tenantId: "t1", username: "tima", role: "user" },
  { id: "tim-b", tenantId: "t1", username: "timb", role: "user" },
  { id: "other", tenantId: "t2", username: "other", role: "user" },
];

function record(overrides) {
  return {
    recordNumber: "26-0001",
    assetKind: "apparatus",
    assetRef: "E1",
    description: "Leak",
    status: "Assigned",
    outOfService: false,
    createdBy: "chief",
    detailsJson: { assets: [{ ref: "E1", label: "Engine 1" }], assignedTo: "" },
    assignedUserId: null,
    ...overrides,
  };
}

test("assigned alert uses the stored user id, including after a rename", async () => {
  const prisma = fakePrisma({
    names: { t1: { chief: "Chief", tima: "Timothy", timb: "Tim" } },
    users,
  });
  await notifyMaintenanceSaved(
    prisma,
    { tenant: { id: "t1" }, auth: { userId: "actor" } },
    {
      before: record({ assignedUserId: null, detailsJson: { assignedTo: "" } }),
      after: record({ assignedUserId: "tim-a", detailsJson: { assignedTo: "Timothy" } }),
    },
  );
  assert.deepEqual(
    prisma.created.notifications.map((row) => row.userId),
    ["tim-a"],
  );
});

test("assigned alert does not fire again when only the display name changed", async () => {
  const prisma = fakePrisma({
    names: { t1: { chief: "Chief", tima: "Timothy", timb: "Tim" } },
    users,
  });
  await notifyMaintenanceSaved(
    prisma,
    { tenant: { id: "t1" }, auth: { userId: "actor" } },
    {
      before: record({ assignedUserId: "tim-a", detailsJson: { assignedTo: "Tim" } }),
      after: record({ assignedUserId: "tim-a", detailsJson: { assignedTo: "Timothy" } }),
    },
  );
  assert.equal(prisma.created.notifications.length, 0);
});

test("a shared display name with no user id does not notify either person", async () => {
  const prisma = fakePrisma({
    names: { t1: { chief: "Chief", tima: "Tim", timb: "Tim" } },
    users,
  });
  await notifyMaintenanceSaved(
    prisma,
    { tenant: { id: "t1" }, auth: { userId: "actor" } },
    {
      before: record({ assignedUserId: null, detailsJson: { assignedTo: "" } }),
      after: record({ assignedUserId: null, detailsJson: { assignedTo: "Tim" } }),
    },
  );
  assert.equal(prisma.created.notifications.length, 0);
});

test("assigned alert ignores a user id from another department", async () => {
  const prisma = fakePrisma({
    names: { t1: { chief: "Chief", tima: "Tim" }, t2: { other: "Other" } },
    users,
  });
  await notifyMaintenanceSaved(
    prisma,
    { tenant: { id: "t1" }, auth: { userId: "actor" } },
    {
      before: record({ assignedUserId: null }),
      after: record({ assignedUserId: "other", detailsJson: { assignedTo: "Other" } }),
    },
  );
  assert.equal(prisma.created.notifications.length, 0);
});
