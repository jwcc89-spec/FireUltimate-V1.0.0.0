import assert from "node:assert/strict";
import test from "node:test";
import { ACCESS_CATALOG_BY_KEY, ACCESS_KEYS } from "./accessCatalog.mjs";
import { hasPermission, isHiddenPermission, resolveAccess, superadminOnlyKeys, whoHasAccess, withoutHiddenPermissions } from "./access.mjs";
import { clinicalQmLockdownAllows } from "./clinicalQm.mjs";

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

/** Sprint module keys (A0): everyone views, admins manage; sub admins also approve time off. */
const SPRINT_VIEW_KEYS = [
  "analytics.view",
  "command360.view",
  "dispatchAudio.view",
  "healthWellness.view",
  "jobBoard.view",
  "journal.view",
  "otCallout.view",
  "otEqualization.view",
  "payrollPreview.view",
  "phonePreview.view",
  "ppe.view",
  "shiftBoard.view",
  "supplies.view",
  "timeOff.view",
  "vacationBid.view",
];
const SPRINT_MANAGE_KEYS = [
  "analytics.manage",
  "command360.manage",
  "dispatchAudio.manage",
  "healthWellness.manage",
  "jobBoard.manage",
  "journal.manage",
  "otCallout.manage",
  "otEqualization.manage",
  "payrollPreview.manage",
  "phonePreview.manage",
  "shiftBoard.manage",
  "vacationBid.manage",
];

test("baseline access snapshot matches current role policy with no grants", async () => {
  const expectedByRole = {
    user: [
      "controlled.sign",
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
      "controlled.sign",
      "ems.write",
      "incidents.view",
      "inventory.complete",
      "maintenance.submit",
      "messages.send.group",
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
      "controlled.manage",
      "controlled.sign",
      "displays.manage",
      "ems.adminFields",
      "ems.manage",
      "ems.qm",
      "ems.qm.clinical",
      "ems.review",
      "ems.write",
      "equipment.manage",
      "groups.manage",
      "hose.manage",
      "incidents.create",
      "incidents.delete",
      "incidents.view",
      "inventory.complete",
      "inventory.manage",
      "maintenance.manage",
      "maintenance.submit",
      "maps.manage",
      "messages.send.group",
      "neris.export",
      "neris.settings",
      "notifications.manage",
      "pay.view",
      "policies.acknowledge",
      "policies.manage",
      "ppe.manage",
      "prevention.manage",
      "reports.edit",
      "scba.manage",
      "schedule.edit",
      "settings.department",
      "supplies.manage",
      "timesheets.approve",
      "timesheets.submit",
      "users.manage",
    ],
    superadmin: [...ACCESS_KEYS].sort(),
  };
  expectedByRole.user = [...expectedByRole.user, ...SPRINT_VIEW_KEYS].sort();
  expectedByRole.subadmin = [...expectedByRole.subadmin, ...SPRINT_VIEW_KEYS, "timeOff.manage"].sort();
  expectedByRole.admin = [...expectedByRole.admin, ...SPRINT_VIEW_KEYS, "timeOff.manage", ...SPRINT_MANAGE_KEYS].sort();

  for (const role of ["user", "subadmin", "admin", "superadmin"]) {
    const prisma = createPrismaMock();
    const request = makeRequest({ role });
    const access = await resolveAccess(prisma, request);
    const moduleKeys = sortedAllowed(access.grants).filter((key) => !key.startsWith("page."));
    const expected = role === "superadmin" ? expectedByRole[role] : expectedByRole[role].filter((key) => !key.startsWith("page."));
    assert.deepEqual(role === "superadmin" ? sortedAllowed(access.grants) : moduleKeys, expected, `${role} baseline changed`);
  }
});

test("each menu page has a View key whose default matches its old admin-only flag", async () => {
  const { MAIN_MENUS } = await import("../../src/appData.ts");
  const pageKeys = ACCESS_KEYS.filter((key) => key.startsWith("page."));
  const used = new Set();
  for (const menu of MAIN_MENUS) {
    for (const submenu of menu.submenus) {
      assert.ok(submenu.accessKey, `${submenu.path} has no accessKey`);
      assert.ok(ACCESS_KEYS.includes(submenu.accessKey), `${submenu.path} uses unknown key ${submenu.accessKey}`);
      if (submenu.editKey) assert.ok(ACCESS_KEYS.includes(submenu.editKey), `${submenu.path} uses unknown edit key ${submenu.editKey}`);
      used.add(submenu.accessKey);
      const wasAdminOnly = Boolean(menu.adminOnly || submenu.adminOnly);
      const superadminOnly = ACCESS_CATALOG_BY_KEY.get(submenu.accessKey)?.minimumRole === "superadmin";
      for (const role of ["user", "subadmin", "admin"]) {
        const access = await resolveAccess(createPrismaMock(), makeRequest({ role }));
        const couldOpenBefore = !superadminOnly && (role === "admin" || !wasAdminOnly);
        assert.equal(access.grants[submenu.accessKey], couldOpenBefore, `${role} on ${submenu.path} changed`);
      }
    }
  }
  assert.deepEqual(pageKeys.filter((key) => !used.has(key)), [], "page keys with no menu page");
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

function createTablePrisma(tables) {
  const groupOk = (groupId, where) => {
    const group = tables.groups.find((row) => row.id === groupId);
    return Boolean(group && group.tenantId === where.group.tenantId && group.deletedAt === where.group.deletedAt);
  };
  return {
    rolePermission: {
      async findMany({ where }) {
        return tables.rolePermissions.filter((row) => row.tenantId === where.tenantId);
      },
      async findUnique({ where }) {
        const { tenantId, permission } = where.tenantId_permission;
        return tables.rolePermissions.find((row) => row.tenantId === tenantId && row.permission === permission) ?? null;
      },
    },
    user: {
      async findMany({ where }) {
        return tables.users.filter((row) => row.tenantId === where.tenantId);
      },
    },
    group: {
      async findMany({ where }) {
        return tables.groups.filter((row) => row.tenantId === where.tenantId && row.deletedAt === where.deletedAt);
      },
    },
    groupMember: {
      async findMany({ where }) {
        return tables.groupMembers.filter(
          (row) =>
            row.tenantId === where.tenantId &&
            (!where.userId || row.userId === where.userId) &&
            groupOk(row.groupId, where),
        );
      },
    },
    accessGrant: {
      async findMany({ where }) {
        return tables.accessGrants.filter((row) => {
          if (row.tenantId !== where.tenantId) return false;
          if (typeof where.permission === "string" && row.permission !== where.permission) return false;
          if (where.permission?.in && !where.permission.in.includes(row.permission)) return false;
          if (!where.OR) return true;
          return where.OR.some((clause) =>
            clause.userId ? row.userId === clause.userId : clause.groupId.in.includes(row.groupId),
          );
        });
      },
    },
  };
}

test("whoHasAccess agrees with resolveAccess for every person and stays in one department", async () => {
  const tables = {
    rolePermissions: [{ tenantId: "tenant-a", permission: "maintenance.manage", minimumRole: "subadmin" }],
    users: [
      { id: "super", tenantId: "tenant-a", username: "super", role: "superadmin" },
      { id: "admin", tenantId: "tenant-a", username: "admin", role: "admin" },
      { id: "sub", tenantId: "tenant-a", username: "sub", role: "subadmin" },
      { id: "maint", tenantId: "tenant-a", username: "maint", role: "user" },
      { id: "both", tenantId: "tenant-a", username: "both", role: "user" },
      { id: "personAllow", tenantId: "tenant-a", username: "pa", role: "user" },
      { id: "personDeny", tenantId: "tenant-a", username: "pd", role: "admin" },
      { id: "oldGroup", tenantId: "tenant-a", username: "old", role: "user" },
      { id: "other", tenantId: "tenant-b", username: "other", role: "user" },
    ],
    groups: [
      { id: "g-maint", tenantId: "tenant-a", name: "Maintenance", deletedAt: null },
      { id: "g-ems", tenantId: "tenant-a", name: "EMS", deletedAt: null },
      { id: "g-old", tenantId: "tenant-a", name: "Old", deletedAt: new Date(0) },
      { id: "g-b", tenantId: "tenant-b", name: "B", deletedAt: null },
    ],
    groupMembers: [
      { tenantId: "tenant-a", userId: "maint", groupId: "g-maint" },
      { tenantId: "tenant-a", userId: "both", groupId: "g-maint" },
      { tenantId: "tenant-a", userId: "both", groupId: "g-ems" },
      { tenantId: "tenant-a", userId: "personDeny", groupId: "g-maint" },
      { tenantId: "tenant-a", userId: "oldGroup", groupId: "g-old" },
      { tenantId: "tenant-b", userId: "other", groupId: "g-b" },
    ],
    accessGrants: [
      { tenantId: "tenant-a", permission: "maintenance.manage", effect: "allow", groupId: "g-maint", userId: null },
      { tenantId: "tenant-a", permission: "maintenance.manage", effect: "deny", groupId: "g-ems", userId: null },
      { tenantId: "tenant-a", permission: "maintenance.manage", effect: "allow", groupId: "g-old", userId: null },
      { tenantId: "tenant-a", permission: "maintenance.manage", effect: "allow", userId: "personAllow", groupId: null },
      { tenantId: "tenant-a", permission: "maintenance.manage", effect: "deny", userId: "personDeny", groupId: null },
      { tenantId: "tenant-a", permission: "users.manage", effect: "allow", groupId: "g-ems", userId: null },
      { tenantId: "tenant-b", permission: "maintenance.manage", effect: "allow", groupId: "g-b", userId: null },
    ],
  };
  const prisma = createTablePrisma(tables);
  for (const permission of ["maintenance.manage", "users.manage", "incidents.view"]) {
    const rows = await whoHasAccess(prisma, "tenant-a", permission);
    assert.deepEqual(
      rows.map((row) => row.userId).sort(),
      tables.users.filter((user) => user.tenantId === "tenant-a").map((user) => user.id).sort(),
      "only this department's people are listed",
    );
    for (const row of rows) {
      const user = tables.users.find((entry) => entry.id === row.userId);
      const access = await resolveAccess(prisma, makeRequest({ tenantId: "tenant-a", role: user.role, userId: user.id }));
      assert.equal(row.hasAccess, access.grants[permission], `${permission} for ${user.id} (${row.reason})`);
    }
  }
  const reasons = Object.fromEntries(
    (await whoHasAccess(prisma, "tenant-a", "maintenance.manage")).map((row) => [row.userId, row.reason]),
  );
  assert.deepEqual(reasons, {
    super: "Superadmin",
    admin: "Role",
    sub: "Role",
    maint: "Group Allow: Maintenance",
    both: "Group Deny: EMS",
    personAllow: "Person Allow",
    personDeny: "Person Deny",
    oldGroup: "Role too low",
  });
  assert.deepEqual(await whoHasAccess(prisma, "tenant-a", "not.a.key"), []);
});

test("Clinical-only reviewer: a User with only ems.qm.clinical is locked to QM; full QM holders and others are unchanged", async () => {
  const allow = (permission, extra) => ({ tenantId: "tenant-a", permission, effect: "allow", ...extra });
  const userGroup = { tenantId: "tenant-a", userId: "user-1", groupId: "g-clinical", groupTenantId: "tenant-a", groupDeletedAt: null };

  const locked = await resolveAccess(
    createPrismaMock({ groupMembers: [userGroup], accessGrants: [allow("ems.qm.clinical", { groupId: "g-clinical" })] }),
    makeRequest({ role: "user" }),
  );
  assert.deepEqual(sortedAllowed(locked.grants), ["ems.qm.clinical"], "only the Clinical QM key stays on");
  assert.equal(locked.clinicalQmOnly, true);
  assert.equal(locked.clinicalQmLockdown, true);

  const withoutGroup = await resolveAccess(createPrismaMock({ groupMembers: [userGroup] }), makeRequest({ role: "user" }));
  assert.equal(withoutGroup.grants["ems.qm.clinical"], false);
  assert.equal(withoutGroup.clinicalQmOnly, false);
  assert.equal(withoutGroup.grants["ems.write"], true, "an ordinary User keeps the usual User access");

  const full = await resolveAccess(
    createPrismaMock({ accessGrants: [allow("ems.qm", { userId: "user-1" }), allow("ems.qm.clinical", { userId: "user-1" })] }),
    makeRequest({ role: "user" }),
  );
  assert.equal(full.grants["ems.qm"], true);
  assert.equal(full.grants["ems.qm.clinical"], true);
  assert.equal(full.clinicalQmOnly, false);
  assert.equal(full.clinicalQmLockdown, false);

  const fullOnly = await resolveAccess(createPrismaMock({ accessGrants: [allow("ems.qm", { userId: "user-1" })] }), makeRequest({ role: "user" }));
  assert.equal(fullOnly.grants["ems.qm.clinical"], true, "everyone with ems.qm also passes the QM route key");
  assert.equal(fullOnly.grants["ems.write"], true);

  const admin = await resolveAccess(createPrismaMock(), makeRequest({ role: "admin" }));
  assert.equal(admin.grants["ems.qm"], true);
  assert.equal(admin.grants["ems.qm.clinical"], true);
  assert.equal(admin.clinicalQmLockdown, false);

  const other = await resolveAccess(
    createPrismaMock({ groupMembers: [userGroup], accessGrants: [allow("ems.qm.clinical", { groupId: "g-clinical" })] }),
    makeRequest({ tenantId: "tenant-b", role: "user" }),
  );
  assert.equal(other.grants["ems.qm.clinical"], false, "a grant in another department does not apply");
});

test("Clinical-only lockdown allows only sign-in, own grants and the QM review routes", () => {
  const allowed = [
    ["GET", "/api/auth/session"],
    ["POST", "/api/auth/logout"],
    ["GET", "/api/permissions"],
    ["GET", "/api/ems/qm/reviews"],
    ["GET", "/api/ems/qm/reviews?typeId=abc"],
    ["POST", "/api/ems/qm/reviews"],
    ["GET", "/api/ems/qm/reviews/abc"],
    ["PATCH", "/api/ems/qm/reviews/abc"],
    ["POST", "/api/ems/qm/reviews/abc/feedback"],
    ["POST", "/api/ems/qm/reviews/abc/notes"],
    ["POST", "/api/ems/qm/reviews/abc/messages"],
  ];
  for (const [method, path] of allowed) assert.equal(clinicalQmLockdownAllows(method, path), true, `${method} ${path}`);
  const blocked = [
    ["GET", "/api/ems/reports"],
    ["GET", "/api/ems/reports/abc"],
    ["GET", "/api/ems/reports/abc/qm"],
    ["GET", "/api/ems/settings"],
    ["GET", "/api/ems/qm/settings"],
    ["PUT", "/api/ems/qm/settings"],
    ["GET", "/api/ems/qm/people"],
    ["PUT", "/api/permissions"],
    ["GET", "/api/incidents"],
    ["GET", "/api/users"],
    ["GET", "/api/department-details"],
    ["GET", "/api/personnel/me"],
    ["GET", "/api/dashboard/summary"],
    ["GET", "/api/notifications"],
    ["GET", "/api/neris/entities"],
    ["GET", "/api/ems/qm/reviews/abc/extra"],
    ["GET", "/api/authx"],
  ];
  for (const [method, path] of blocked) assert.equal(clinicalQmLockdownAllows(method, path), false, `${method} ${path}`);
});

test("admin and superadmin can edit access; subadmin and user cannot", async () => {
  for (const [role, expected] of [["user", false], ["subadmin", false], ["admin", true], ["superadmin", true]]) {
    const access = await resolveAccess(createPrismaMock(), makeRequest({ role }));
    assert.equal(access.canEditAccess, expected, role);
  }
});

test("superadmin-only permissions are hidden from admin and below", () => {
  for (const role of ["user", "subadmin", "admin"]) {
    assert.equal(isHiddenPermission("neris.debug", role), true, role);
    assert.equal(isHiddenPermission("page.superAdmin.view", role), true, role);
    assert.equal(isHiddenPermission("incidents.view", role), false, role);
  }
  assert.equal(isHiddenPermission("neris.debug", "superadmin"), false);
  assert.equal(isHiddenPermission("made.up.key", "admin"), true);
  assert.deepEqual(
    withoutHiddenPermissions({ "neris.debug": true, "incidents.view": true }, "admin"),
    { "neris.debug": false, "incidents.view": true },
  );
});

test("a page a superadmin raised to superadmin-only is denied to admins, not dropped", async () => {
  const prisma = createPrismaMock({
    rolePermissions: [{ tenantId: "tenant-a", permission: "page.dispatchParsing.view", minimumRole: "superadmin" }],
  });
  const admin = await resolveAccess(prisma, makeRequest({ role: "admin" }));
  const shown = withoutHiddenPermissions(admin.grants, "admin", admin.minimumRoles);
  assert.equal(shown["page.dispatchParsing.view"], false);
  assert.equal(isHiddenPermission("page.dispatchParsing.view", "admin", admin.minimumRoles), true);

  const superadmin = await resolveAccess(prisma, makeRequest({ role: "superadmin" }));
  const keys = superadminOnlyKeys("superadmin", superadmin.minimumRoles);
  assert.ok(keys.includes("page.dispatchParsing.view"));
  assert.ok(keys.includes("neris.debug"));
  assert.ok(!keys.includes("incidents.view"));
  assert.deepEqual(superadminOnlyKeys("admin", superadmin.minimumRoles), []);
});
