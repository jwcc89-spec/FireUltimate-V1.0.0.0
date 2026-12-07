import assert from "node:assert/strict";
import test from "node:test";
import { ACCESS_KEYS } from "./accessCatalog.mjs";
import { hasPermission, resolveAccess } from "./access.mjs";

function createPrismaMock({ rolePermissions = [], groupMembers = [], accessGrants = [] } = {}) {
  const calls = {
    rolePermission: [],
    groupMember: [],
    accessGrant: [],
  };

  return {
    rolePermission: {
      async findMany({ where }) {
        calls.rolePermission.push({ where });
        return rolePermissions
          .filter((row) => row.tenantId === where.tenantId)
          .map((row) => ({ permission: row.permission, minimumRole: row.minimumRole }));
      },
    },
    groupMember: {
      async findMany({ where }) {
        calls.groupMember.push({ where });
        return groupMembers
          .filter((row) =>
            row.tenantId === where.tenantId &&
            row.userId === where.userId &&
            row.groupTenantId === where.group?.tenantId &&
            row.groupDeletedAt === where.group?.deletedAt,
          )
          .map((row) => ({ groupId: row.groupId }));
      },
    },
    accessGrant: {
      async findMany({ where }) {
        calls.accessGrant.push({ where });
        const acceptedPermissions = new Set(where.permission?.in ?? []);
        return accessGrants.filter((row) => {
          if (row.tenantId !== where.tenantId) return false;
          if (!acceptedPermissions.has(row.permission)) return false;
          const clauses = where.OR ?? [];
          if (clauses.length === 0) return false;
          return clauses.some((clause) => {
            if (clause.userId) return row.userId === clause.userId;
            if (clause.groupId?.in) return clause.groupId.in.includes(row.groupId ?? "");
            return false;
          });
        }).map((row) => ({
          permission: row.permission,
          effect: row.effect,
          userId: row.userId ?? null,
          groupId: row.groupId ?? null,
        }));
      },
    },
    __calls: calls,
  };
}

function makeRequest({ tenantId = "tenant-a", role = "user", userId = "user-1" } = {}) {
  return {
    tenant: { id: tenantId },
    auth: { role, userId },
  };
}

function sortedAllowed(grants) {
  return Object.entries(grants)
    .filter(([, allowed]) => allowed)
    .map(([key]) => key)
    .sort();
}

test("baseline access snapshot matches current role policy with no grants", async () => {
  const expectedByRole = {
    user: [
      "ems.write",
      "incidents.view",
      "inventory.complete",
      "maintenance.submit",
      "policies.acknowledge",
      "reports.edit",
      "schedule.edit",
      "timesheets.submit",
    ],
    subadmin: [
      "ems.write",
      "incidents.view",
      "inventory.complete",
      "maintenance.submit",
      "policies.acknowledge",
      "reports.edit",
      "schedule.edit",
      "timesheets.submit",
    ],
    admin: [
      "billing.settings",
      "billing.submit",
      "billing.view",
      "cad.emails.view",
      "cad.rules",
      "displays.manage",
      "ems.manage",
      "ems.review",
      "ems.write",
      "groups.manage",
      "incidents.create",
      "incidents.delete",
      "incidents.view",
      "inventory.complete",
      "inventory.manage",
      "maintenance.manage",
      "maintenance.submit",
      "maps.manage",
      "neris.export",
      "neris.settings",
      "pay.view",
      "policies.acknowledge",
      "policies.manage",
      "prevention.manage",
      "reports.edit",
      "schedule.edit",
      "settings.department",
      "timesheets.approve",
      "timesheets.submit",
      "users.manage",
    ],
    superadmin: [...ACCESS_KEYS].sort(),
  };

  for (const role of ["user", "subadmin", "admin", "superadmin"]) {
    const prisma = createPrismaMock();
    const request = makeRequest({ role });
    const access = await resolveAccess(prisma, request);
    assert.deepEqual(sortedAllowed(access.grants), expectedByRole[role], `${role} baseline changed`);
  }
});

test("role minimum override still controls baseline when no access grants exist", async () => {
  const prisma = createPrismaMock({
    rolePermissions: [{ tenantId: "tenant-a", permission: "incidents.create", minimumRole: "user" }],
  });
  const request = makeRequest({ role: "user" });
  const access = await resolveAccess(prisma, request);
  assert.equal(access.grants["incidents.create"], true);
});

test("grant precedence is person deny > person allow > group deny > group allow > role minimum", async () => {
  const base = {
    groupMembers: [{ tenantId: "tenant-a", userId: "user-1", groupId: "group-1", groupTenantId: "tenant-a", groupDeletedAt: null }],
  };

  {
    const prisma = createPrismaMock({
      ...base,
      accessGrants: [{ tenantId: "tenant-a", permission: "users.manage", effect: "allow", groupId: "group-1" }],
    });
    const access = await resolveAccess(prisma, makeRequest({ role: "user" }));
    assert.equal(access.grants["users.manage"], true, "group allow should grant when baseline denies");
  }

  {
    const prisma = createPrismaMock({
      ...base,
      accessGrants: [
        { tenantId: "tenant-a", permission: "users.manage", effect: "allow", groupId: "group-1" },
        { tenantId: "tenant-a", permission: "users.manage", effect: "deny", groupId: "group-1" },
      ],
    });
    const access = await resolveAccess(prisma, makeRequest({ role: "user" }));
    assert.equal(access.grants["users.manage"], false, "group deny should override group allow");
  }

  {
    const prisma = createPrismaMock({
      ...base,
      accessGrants: [
        { tenantId: "tenant-a", permission: "users.manage", effect: "deny", groupId: "group-1" },
        { tenantId: "tenant-a", permission: "users.manage", effect: "allow", userId: "user-1" },
      ],
    });
    const access = await resolveAccess(prisma, makeRequest({ role: "user" }));
    assert.equal(access.grants["users.manage"], true, "person allow should override group deny");
  }

  {
    const prisma = createPrismaMock({
      ...base,
      accessGrants: [
        { tenantId: "tenant-a", permission: "users.manage", effect: "allow", groupId: "group-1" },
        { tenantId: "tenant-a", permission: "users.manage", effect: "deny", userId: "user-1" },
      ],
    });
    const access = await resolveAccess(prisma, makeRequest({ role: "user" }));
    assert.equal(access.grants["users.manage"], false, "person deny should override group allow");
  }
});

test("tenant isolation: resolver queries are tenant-scoped and ignore foreign grants", async () => {
  const prisma = createPrismaMock({
    rolePermissions: [{ tenantId: "tenant-b", permission: "users.manage", minimumRole: "user" }],
    groupMembers: [{ tenantId: "tenant-b", userId: "user-1", groupId: "group-b", groupTenantId: "tenant-b", groupDeletedAt: null }],
    accessGrants: [
      { tenantId: "tenant-b", permission: "users.manage", effect: "allow", userId: "user-1" },
      { tenantId: "tenant-b", permission: "users.manage", effect: "allow", groupId: "group-b" },
    ],
  });

  const request = makeRequest({ tenantId: "tenant-a", role: "user", userId: "user-1" });
  const access = await resolveAccess(prisma, request);
  assert.equal(access.grants["users.manage"], false, "foreign tenant grants must not leak");
  assert.equal(await hasPermission(prisma, request, "users.manage"), false);

  assert.equal(prisma.__calls.rolePermission[0].where.tenantId, "tenant-a");
  assert.equal(prisma.__calls.groupMember[0].where.tenantId, "tenant-a");
  assert.equal(prisma.__calls.accessGrant[0].where.tenantId, "tenant-a");
});
