import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { register } from "./groups.mjs";

function pick(row, select) {
  if (!select) return { ...row };
  const out = {};
  for (const key of Object.keys(select)) {
    if (select[key] === true) out[key] = row[key];
    else if (key === "user" && select.user?.select) {
      out.user = pick(row.user, select.user.select);
    }
  }
  return out;
}

function createFakePrisma() {
  const tables = {
    users: [],
    groups: [],
    groupMembers: [],
    accessGrants: [],
    rolePermissions: [],
    departmentDetails: [],
    accountAuditLogs: [],
  };
  let nextId = 1;
  const next = (prefix) => `${prefix}${nextId++}`;

  const activeGroup = (groupId) => tables.groups.find((group) => group.id === groupId && group.deletedAt == null);

  const prisma = {
    tables,
    departmentDetails: {
      async findUnique({ where, select }) {
        const row = tables.departmentDetails.find((entry) => entry.tenantId === where.tenantId) ?? null;
        if (!row) return null;
        return pick(row, select);
      },
    },
    rolePermission: {
      async findMany({ where, select }) {
        return tables.rolePermissions
          .filter((row) => row.tenantId === where.tenantId)
          .map((row) => pick(row, select));
      },
    },
    user: {
      async findMany({ where, select, orderBy } = {}) {
        let rows = tables.users.filter((row) => {
          if (!where) return true;
          if (where.tenantId && row.tenantId !== where.tenantId) return false;
          if (where.id && row.id !== where.id) return false;
          return true;
        });
        if (orderBy?.username === "asc") {
          rows = [...rows].sort((left, right) => left.username.localeCompare(right.username));
        }
        return rows.map((row) => pick(row, select));
      },
      async findFirst({ where, select } = {}) {
        const row = tables.users.find((entry) => {
          if (!where) return true;
          if (where.tenantId && entry.tenantId !== where.tenantId) return false;
          if (where.id && entry.id !== where.id) return false;
          return true;
        });
        return row ? pick(row, select) : null;
      },
    },
    group: {
      async findMany({ where, select, orderBy } = {}) {
        let rows = tables.groups.filter((row) => {
          if (!where) return true;
          if (where.tenantId && row.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && row.deletedAt != null) return false;
          if (where.id?.in && !where.id.in.includes(row.id)) return false;
          return true;
        });
        if (orderBy?.name === "asc") {
          rows = [...rows].sort((left, right) => left.name.localeCompare(right.name));
        }
        return rows.map((row) => pick(row, select));
      },
      async findFirst({ where, select } = {}) {
        const row = tables.groups.find((entry) => {
          if (!where) return true;
          if (where.id && entry.id !== where.id) return false;
          if (where.tenantId && entry.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && entry.deletedAt != null) return false;
          return true;
        });
        return row ? pick(row, select) : null;
      },
      async create({ data, select }) {
        const row = {
          id: next("group_"),
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          ...data,
        };
        tables.groups.push(row);
        return pick(row, select);
      },
      async updateMany({ where, data }) {
        const rows = tables.groups.filter((entry) => {
          if (where.id && entry.id !== where.id) return false;
          if (where.tenantId && entry.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && entry.deletedAt != null) return false;
          return true;
        });
        for (const row of rows) Object.assign(row, data, { updatedAt: new Date() });
        return { count: rows.length };
      },
    },
    groupMember: {
      async findMany({ where, select } = {}) {
        const rows = tables.groupMembers.filter((row) => {
          if (!where) return true;
          if (where.tenantId && row.tenantId !== where.tenantId) return false;
          if (where.userId && row.userId !== where.userId) return false;
          if (where.groupId?.in && !where.groupId.in.includes(row.groupId)) return false;
          if (where.groupId?.not && row.groupId === where.groupId.not) return false;
          if (where.groupId && typeof where.groupId === "string" && row.groupId !== where.groupId) return false;
          if (where.isLeader !== undefined && row.isLeader !== where.isLeader) return false;
          if (where.group) {
            const group = tables.groups.find((entry) => entry.id === row.groupId);
            if (!group) return false;
            if (where.group.tenantId && group.tenantId !== where.group.tenantId) return false;
            if (where.group.deletedAt === null && group.deletedAt != null) return false;
          }
          return true;
        });
        return rows.map((row) =>
          pick(
            {
              ...row,
              user: tables.users.find((user) => user.id === row.userId),
            },
            select,
          ),
        );
      },
      async findFirst({ where, select } = {}) {
        const rows = await this.findMany({ where, select });
        return rows[0] ?? null;
      },
      async upsert({ where, create, update }) {
        const key = where.tenantId_groupId_userId;
        const existing = tables.groupMembers.find(
          (row) => row.tenantId === key.tenantId && row.groupId === key.groupId && row.userId === key.userId,
        );
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return { ...existing };
        }
        const row = {
          id: next("member_"),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...create,
        };
        tables.groupMembers.push(row);
        return { ...row };
      },
      async deleteMany({ where }) {
        const keep = [];
        let removed = 0;
        for (const row of tables.groupMembers) {
          const match =
            (!where.tenantId || row.tenantId === where.tenantId) &&
            (!where.groupId || row.groupId === where.groupId) &&
            (!where.userId || row.userId === where.userId);
          if (match) removed += 1;
          else keep.push(row);
        }
        tables.groupMembers.length = 0;
        tables.groupMembers.push(...keep);
        return { count: removed };
      },
    },
    accessGrant: {
      async findMany({ where, select, orderBy } = {}) {
        let rows = tables.accessGrants.filter((row) => {
          if (!where) return true;
          if (where.tenantId && row.tenantId !== where.tenantId) return false;
          if (where.groupId && typeof where.groupId === "string" && row.groupId !== where.groupId) return false;
          if (where.groupId?.in && !where.groupId.in.includes(row.groupId)) return false;
          if (where.permission && typeof where.permission === "string" && row.permission !== where.permission) return false;
          if (where.permission?.in && !where.permission.in.includes(row.permission)) return false;
          if (where.effect && row.effect !== where.effect) return false;
          if (where.OR) {
            const ok = where.OR.some((clause) => {
              if (clause.userId) return row.userId === clause.userId;
              if (clause.groupId?.in) return clause.groupId.in.includes(row.groupId ?? "");
              return false;
            });
            if (!ok) return false;
          }
          return true;
        });
        if (orderBy) {
          const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
          rows = [...rows].sort((left, right) => {
            for (const rule of rules) {
              const [key, dir] = Object.entries(rule)[0];
              const lv = String(left[key] ?? "");
              const rv = String(right[key] ?? "");
              if (lv === rv) continue;
              return dir === "asc" ? lv.localeCompare(rv) : rv.localeCompare(lv);
            }
            return 0;
          });
        }
        return rows.map((row) => pick(row, select));
      },
      async upsert({ where, create, update }) {
        const key = where.tenantId_permission_groupId ?? where.tenantId_permission_userId;
        const existing = tables.accessGrants.find(
          (row) =>
            row.tenantId === key.tenantId &&
            row.permission === key.permission &&
            row.groupId === (key.groupId ?? null) &&
            row.userId === (key.userId ?? null),
        );
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return { ...existing };
        }
        const row = {
          id: next("grant_"),
          tenantId: key.tenantId,
          permission: key.permission,
          groupId: key.groupId ?? null,
          userId: key.userId ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: "system",
          updatedBy: "system",
          ...create,
        };
        tables.accessGrants.push(row);
        return { ...row };
      },
      async deleteMany({ where }) {
        const keep = [];
        let removed = 0;
        for (const row of tables.accessGrants) {
          const match =
            (!where.tenantId || row.tenantId === where.tenantId) &&
            (!where.permission || row.permission === where.permission) &&
            (where.groupId ? row.groupId === where.groupId : true) &&
            (where.userId ? row.userId === where.userId : true);
          if (match) removed += 1;
          else keep.push(row);
        }
        tables.accessGrants.length = 0;
        tables.accessGrants.push(...keep);
        return { count: removed };
      },
    },
    accountAuditLog: {
      async create({ data }) {
        tables.accountAuditLogs.push({ ...data });
        return data;
      },
    },
  };
  prisma.tables = tables;

  prisma.seed = ({ users = [], groups = [], members = [], grants = [], rolePermissions = [], namesByUsername = {} }) => {
    tables.users.push(...users.map((row) => ({ ...row })));
    tables.groups.push(...groups.map((row) => ({ deletedAt: null, createdAt: new Date(), updatedAt: new Date(), ...row })));
    tables.groupMembers.push(...members.map((row) => ({ createdAt: new Date(), updatedAt: new Date(), ...row })));
    tables.accessGrants.push(
      ...grants.map((row) => ({
        id: row.id ?? next("grant_"),
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: null,
        groupId: null,
        ...row,
      })),
    );
    tables.rolePermissions.push(...rolePermissions.map((row) => ({ ...row })));
    tables.departmentDetails.push({ tenantId: "tenantA", payloadJson: { userFullNames: namesByUsername } });
  };

  prisma.activeGroup = activeGroup;
  return prisma;
}

async function startServer(seed) {
  const prisma = createFakePrisma();
  prisma.seed(seed);
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const userId = request.get("x-user-id") || "user_admin";
    const role = request.get("x-role") || "admin";
    const username = request.get("x-username") || userId;
    request.tenant = { id: request.get("x-tenant") || "tenantA", slug: "tenantA" };
    request.auth = { userId, role, username };
    next();
  });
  register(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { tenant = "tenantA", role = "admin", userId = "user_admin", username = "admin", body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "x-tenant": tenant,
        "x-role": role,
        "x-user-id": userId,
        "x-username": username,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("group routes map to groups.manage while leader member routes stay route-checked", () => {
  assert.equal(permissionForRequest("GET", "/api/groups"), "groups.manage");
  assert.equal(permissionForRequest("POST", "/api/groups"), "groups.manage");
  assert.equal(permissionForRequest("PATCH", "/api/groups/group_1"), "groups.manage");
  assert.equal(permissionForRequest("DELETE", "/api/groups/group_1"), "groups.manage");
  assert.equal(permissionForRequest("GET", "/api/groups/group_1/permissions"), "groups.manage");
  assert.equal(permissionForRequest("PUT", "/api/groups/group_1/permissions"), "groups.manage");
  assert.equal(permissionForRequest("GET", "/api/groups/mine"), null);
  assert.equal(permissionForRequest("POST", "/api/groups/group_1/members"), null);
  assert.equal(permissionForRequest("DELETE", "/api/groups/group_1/members/user_2"), null);
});

test("groups list is tenant-scoped and admin-only", async () => {
  const { call, close } = await startServer({
    users: [
      { id: "user_admin", tenantId: "tenantA", username: "adminA", role: "admin" },
      { id: "user_other", tenantId: "tenantB", username: "adminB", role: "admin" },
    ],
    groups: [
      { id: "group_a", tenantId: "tenantA", name: "Maintenance", description: "" },
      { id: "group_b", tenantId: "tenantB", name: "Other Dept", description: "" },
    ],
  });
  try {
    const own = await call("GET", "/api/groups", { tenant: "tenantA", role: "admin", userId: "user_admin" });
    assert.equal(own.status, 200);
    assert.equal(own.json.data.groups.length, 1);
    assert.equal(own.json.data.groups[0].name, "Maintenance");

    const denied = await call("GET", "/api/groups", { tenant: "tenantA", role: "user", userId: "user_admin" });
    assert.equal(denied.status, 403);
  } finally {
    await close();
  }
});

test("group leader cannot add members when the group grants permissions they do not already hold", async () => {
  const { call, close } = await startServer({
    users: [
      { id: "user_admin", tenantId: "tenantA", username: "adminA", role: "admin" },
      { id: "user_leader", tenantId: "tenantA", username: "leaderA", role: "user" },
      { id: "user_target", tenantId: "tenantA", username: "targetA", role: "user" },
    ],
    groups: [{ id: "group_main", tenantId: "tenantA", name: "Maintenance", description: "" }],
    members: [{ id: "member_leader", tenantId: "tenantA", groupId: "group_main", userId: "user_leader", isLeader: true }],
    grants: [{ tenantId: "tenantA", groupId: "group_main", permission: "users.manage", effect: "allow" }],
  });
  try {
    const denied = await call("POST", "/api/groups/group_main/members", {
      role: "user",
      userId: "user_leader",
      username: "leaderA",
      body: { userId: "user_target", isLeader: false },
    });
    assert.equal(denied.status, 403);

    await call("PUT", "/api/groups/group_main/permissions", {
      role: "admin",
      userId: "user_admin",
      username: "adminA",
      body: { permission: "users.manage", effect: "" },
    });
    await call("PUT", "/api/groups/group_main/permissions", {
      role: "admin",
      userId: "user_admin",
      username: "adminA",
      body: { permission: "incidents.view", effect: "allow" },
    });
    const allowed = await call("POST", "/api/groups/group_main/members", {
      role: "user",
      userId: "user_leader",
      username: "leaderA",
      body: { userId: "user_target", isLeader: false },
    });
    assert.equal(allowed.status, 200);
  } finally {
    await close();
  }
});

test("admins can set only permissions they already hold (superadmin bypasses)", async () => {
  const { prisma, call, close } = await startServer({
    users: [
      { id: "user_admin", tenantId: "tenantA", username: "adminA", role: "admin" },
      { id: "user_super", tenantId: "tenantA", username: "rootA", role: "superadmin" },
    ],
    groups: [{ id: "group_main", tenantId: "tenantA", name: "Maintenance", description: "" }],
  });
  try {
    const denied = await call("PUT", "/api/groups/group_main/permissions", {
      role: "admin",
      userId: "user_admin",
      username: "adminA",
      body: { permission: "neris.debug", effect: "allow" },
    });
    // Superadmin-only keys are hidden from admins, so the server treats them as unknown.
    assert.equal(denied.status, 400);

    const allowed = await call("PUT", "/api/groups/group_main/permissions", {
      role: "superadmin",
      userId: "user_super",
      username: "rootA",
      body: { permission: "neris.debug", effect: "allow" },
    });
    assert.equal(allowed.status, 200);

    const removed = await call("PUT", "/api/groups/group_main/permissions", {
      role: "superadmin",
      userId: "user_super",
      username: "rootA",
      body: { permission: "neris.debug", effect: "" },
    });
    assert.equal(removed.status, 200);
    const audit = prisma.tables.accountAuditLogs;
    assert.equal(audit.length, 2, "the refused change is not audited");
    assert.deepEqual(
      audit.map((entry) => [entry.tenantId, entry.actorUsername, entry.action, entry.targetUsername]),
      [
        ["tenantA", "rootA", "access", "Group: Maintenance"],
        ["tenantA", "rootA", "access", "Group: Maintenance"],
      ],
    );
    assert.match(audit[0].detail, /Use NERIS debug tools" to Allow/);
    assert.match(audit[1].detail, /Removed override/);
  } finally {
    await close();
  }
});

test("group leaders only see led groups in /api/groups/mine", async () => {
  const { call, close } = await startServer({
    users: [
      { id: "user_leader", tenantId: "tenantA", username: "leaderA", role: "user" },
      { id: "user_member", tenantId: "tenantA", username: "memberA", role: "user" },
    ],
    groups: [
      { id: "group_led", tenantId: "tenantA", name: "Led Group", description: "" },
      { id: "group_member", tenantId: "tenantA", name: "Member Group", description: "" },
    ],
    members: [
      { id: "member_1", tenantId: "tenantA", groupId: "group_led", userId: "user_leader", isLeader: true },
      { id: "member_2", tenantId: "tenantA", groupId: "group_member", userId: "user_leader", isLeader: false },
      { id: "member_3", tenantId: "tenantA", groupId: "group_member", userId: "user_member", isLeader: true },
    ],
  });
  try {
    const mine = await call("GET", "/api/groups/mine", {
      role: "user",
      userId: "user_leader",
      username: "leaderA",
    });
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.json.data.groups.map((group) => group.id), ["group_led"]);
  } finally {
    await close();
  }
});

test("admins do not see superadmin accounts in the groups people list", async () => {
  const { call, close } = await startServer({
    users: [
      { id: "user_admin", tenantId: "tenantA", username: "adminA", role: "admin" },
      { id: "user_super", tenantId: "tenantA", username: "superadmin", role: "superadmin" },
    ],
    groups: [],
  });
  try {
    const asAdmin = await call("GET", "/api/groups", { tenant: "tenantA", role: "admin", userId: "user_admin" });
    assert.equal(asAdmin.status, 200);
    assert.deepEqual(asAdmin.json.data.people.map((person) => person.username), ["adminA"]);

    const asSuper = await call("GET", "/api/groups", { tenant: "tenantA", role: "superadmin", userId: "user_super" });
    assert.deepEqual(asSuper.json.data.people.map((person) => person.username).sort(), ["adminA", "superadmin"]);
  } finally {
    await close();
  }
});
