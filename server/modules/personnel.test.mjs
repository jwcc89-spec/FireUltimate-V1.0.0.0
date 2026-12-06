import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { csvNameMatches, importRowPatch, memberLevels, namesFor, normalizeEmail, normalizePhone, register, splitFullName } from "./personnel.mjs";

const USERS = [
  { id: "u-tim", tenantId: "tenantA", username: "timj" },
  { id: "u-ann", tenantId: "tenantA", username: "annm" },
  { id: "u-bob", tenantId: "tenantB", username: "bobb" },
];
const FULL_NAMES = {
  tenantA: { timj: "Tim Johnson", annm: "Mary Ann Miller" },
  tenantB: { bobb: "Bob Brown" },
};

function createFakePrisma() {
  const tables = { personnelDetails: [], accountAuditLog: [] };
  let nextId = 1;
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (key === "NOT") return !Object.entries(expected).every(([k, v]) => row[k] === v);
      return row[key] === expected;
    });
  const prisma = {
    tables,
    user: {
      findMany: async ({ where }) => USERS.filter((row) => matches(row, where)).map(({ id, username }) => ({ id, username })),
      findFirst: async ({ where }) => {
        const row = USERS.find((entry) => matches(entry, where));
        return row ? { id: row.id, username: row.username } : null;
      },
    },
    departmentDetails: {
      findUnique: async ({ where }) => ({ payloadJson: { userFullNames: FULL_NAMES[where.tenantId] ?? {} } }),
    },
    rolePermission: { findUnique: async () => null },
    accountAuditLog: { create: async ({ data }) => tables.accountAuditLog.push(data) },
    personnelDetails: {
      findUnique: async ({ where }) => tables.personnelDetails.find((row) => row.userId === where.userId) ?? null,
      findMany: async ({ where, select }) => {
        const rows = tables.personnelDetails.filter((row) => matches(row, where));
        if (!select?.user) return rows;
        return rows.map((row) => ({ emsLevel: row.emsLevel, user: { username: USERS.find((u) => u.id === row.userId).username } }));
      },
      upsert: async ({ where, create, update }) => {
        const row = tables.personnelDetails.find((entry) => entry.userId === where.userId);
        if (row) return Object.assign(row, update);
        const created = {
          id: `p${nextId++}`,
          firstName: "",
          lastName: "",
          personnelId: "",
          email: "",
          phone: "",
          phoneVerifiedAt: null,
          emsLevel: "",
          emsLicenseNumber: "",
          emsLicenseExpiresOn: null,
          ...create,
        };
        tables.personnelDetails.push(created);
        return created;
      },
    },
  };
  return prisma;
}

async function startServer() {
  const prisma = createFakePrisma();
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: request.get("x-user"), username: request.get("x-user"), role: request.get("x-role") };
    next();
  });
  register(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { tenant = "tenantA", user = "u-tim", role = "user", body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": user, "x-role": role },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("personnel permissions: admin edits need users.manage, EMS edits need ems.manage, own record is open", () => {
  assert.equal(permissionForRequest("GET", "/api/personnel"), null);
  assert.equal(permissionForRequest("GET", "/api/personnel/me"), null);
  assert.equal(permissionForRequest("PATCH", "/api/personnel/me"), null);
  assert.equal(permissionForRequest("PATCH", "/api/personnel/u-tim"), "users.manage");
  assert.equal(permissionForRequest("PATCH", "/api/personnel/u-tim/ems"), "ems.manage");
  assert.equal(permissionForRequest("POST", "/api/personnel/import"), "users.manage");
});

test("names split at the last space; phones and emails are cleaned", () => {
  assert.deepEqual(splitFullName("Mary Ann  Miller"), { firstName: "Mary Ann", lastName: "Miller" });
  assert.deepEqual(splitFullName("Cher"), { firstName: "Cher", lastName: "" });
  assert.deepEqual(namesFor({ firstName: "Mary", lastName: "Ann Miller" }, "Mary Ann Miller"), { firstName: "Mary", lastName: "Ann Miller" });
  assert.deepEqual(namesFor({ firstName: "Old", lastName: "Name" }, "Tim Johnson"), { firstName: "Tim", lastName: "Johnson" });
  assert.equal(normalizePhone("(815) 555-0142"), "+18155550142");
  assert.equal(normalizePhone("1-815-555-0142"), "+18155550142");
  assert.equal(normalizePhone("+44 20 7946 0958"), "+442079460958");
  assert.equal(normalizePhone(""), "");
  assert.throws(() => normalizePhone("555-0142"));
  assert.equal(normalizeEmail(" Tim@Example.org "), "tim@example.org");
  assert.throws(() => normalizeEmail("not-an-email"));
});

test("CSV rows fill only filled cells and never rename an account", () => {
  const fixed = importRowPatch({ firstName: "Mary", lastName: "Ann Miller", email: "ann@example.org", phone: "" }, "Mary Ann Miller");
  assert.deepEqual(fixed.data, { firstName: "Mary", lastName: "Ann Miller", email: "ann@example.org" });
  assert.deepEqual(fixed.notes, []);
  const renamed = importRowPatch({ firstName: "Timothy", lastName: "Johnson", phone: "8155550142" }, "Tim Johnson");
  assert.deepEqual(renamed.data, { phone: "+18155550142" });
  assert.equal(renamed.notes.length, 1);
});

test("admins see every field; EMS managers see names and EMS fields; members are refused the list", async () => {
  const { call, close } = await startServer();
  try {
    const saved = await call("PATCH", "/api/personnel/u-tim", {
      role: "admin",
      body: { personnelId: "1042", email: "tim@example.org", phone: "815-555-0142", emsLevel: "9925007", emsLicenseNumber: "EMT123", emsLicenseExpiresOn: "2027-06-30" },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.data.phone, "+18155550142");

    const admin = await call("GET", "/api/personnel", { role: "admin" });
    assert.equal(admin.json.scope, "all");
    assert.deepEqual(admin.json.data.map((row) => row.username).sort(), ["annm", "timj"]);
    const tim = admin.json.data.find((row) => row.username === "timj");
    assert.equal(tim.email, "tim@example.org");
    assert.equal(tim.firstName, "Tim");
    assert.equal(tim.emsLicenseExpiresOn, "2027-06-30");
    assert.deepEqual(admin.json.data.find((row) => row.username === "annm").lastName, "Miller");


    assert.equal((await call("GET", "/api/personnel", { role: "user" })).status, 403);
  } finally {
    await close();
  }
});

test("EMS managers without users.manage get only names and EMS fields", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.rolePermission.findUnique = async ({ where }) =>
      where.tenantId_permission?.permission === "ems.manage" ? { minimumRole: "subadmin" } : null;
    await call("PATCH", "/api/personnel/u-tim", { role: "admin", body: { email: "tim@example.org", emsLicenseNumber: "EMT123" } });
    const ems = await call("GET", "/api/personnel", { role: "subadmin" });
    assert.equal(ems.status, 200);
    assert.equal(ems.json.scope, "ems");
    const tim = ems.json.data.find((row) => row.username === "timj");
    assert.equal(tim.emsLicenseNumber, "EMT123");
    assert.equal("email" in tim, false);
    assert.equal("phone" in tim, false);
  } finally {
    await close();
  }
});

test("members change only their own name, email and phone; a new phone clears confirmation", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const own = await call("PATCH", "/api/personnel/me", {
      body: { email: "tim@example.org", phone: "8155550142", personnelId: "999", emsLicenseNumber: "HACK" },
    });
    assert.equal(own.status, 200);
    const row = prisma.tables.personnelDetails[0];
    assert.equal(row.userId, "u-tim");
    assert.equal(row.personnelId, "");
    assert.equal(row.emsLicenseNumber, "");
    row.phoneVerifiedAt = new Date();

    await call("PATCH", "/api/personnel/me", { body: { email: "tim2@example.org" } });
    assert.ok(row.phoneVerifiedAt, "changing only the email keeps the phone confirmed");
    await call("PATCH", "/api/personnel/me", { body: { phone: "8155550199" } });
    assert.equal(row.phoneVerifiedAt, null);

    const me = await call("GET", "/api/personnel/me");
    assert.equal(me.json.data.phone, "+18155550199");
    assert.equal(me.json.data.phoneVerified, false);

    assert.equal((await call("PATCH", "/api/personnel/me", { body: { phone: "12" } })).status, 400);
    assert.ok(prisma.tables.accountAuditLog.every((entry) => !entry.detail.includes("815")), "audit never stores the values");
  } finally {
    await close();
  }
});

test("one department can never read or edit another department's people", async () => {
  const { prisma, call, close } = await startServer();
  try {
    assert.equal((await call("PATCH", "/api/personnel/u-bob", { role: "admin", body: { email: "x@example.org" } })).status, 404);
    assert.equal(prisma.tables.personnelDetails.length, 0);
    await call("PATCH", "/api/personnel/u-bob", { tenant: "tenantB", user: "u-bob", role: "admin", body: { email: "bob@example.org" } });
    const listA = await call("GET", "/api/personnel", { role: "admin" });
    assert.ok(listA.json.data.every((row) => row.username !== "bobb"));
    assert.deepEqual(await memberLevels(prisma, "tenantA"), []);
  } finally {
    await close();
  }
});

test("CSV import matches by username, then by full name, and reports rows it could not place", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const result = await call("POST", "/api/personnel/import", {
      role: "admin",
      body: {
        rows: [
          { username: "TIMJ", email: "tim@example.org", emsLevel: "9925005" },
          { firstName: "Mary Ann", lastName: "Miller", phone: "(815) 555-0100" },
          { username: "nobody", email: "n@example.org" },
          { username: "bobb", email: "b@example.org" },
          { username: "annm", email: "bad" },
          { username: "timj", firstName: "Tim", lastName: "Jonson", email: "x@example.org" },
        ],
      },
    });
    assert.equal(result.status, 200);
    assert.deepEqual(result.json.data.map((row) => row.status), ["updated", "updated", "notFound", "notFound", "error", "error"]);
    assert.equal(prisma.tables.personnelDetails.length, 2);
    assert.deepEqual(await memberLevels(prisma, "tenantA"), [{ name: "Tim Johnson", level: "9925005" }]);
  } finally {
    await close();
  }
});

test("CSV name cells must agree with the account a username points to", () => {
  assert.equal(csvNameMatches("Mary Ann Miller", "", ""), true);
  assert.equal(csvNameMatches("Mary Ann Miller", "Mary Ann", "Miller"), true);
  assert.equal(csvNameMatches("Mary Ann Miller", "mary ann", ""), true);
  assert.equal(csvNameMatches("Mary Ann Miller", "", "Miller"), true);
  assert.equal(csvNameMatches("Mary Ann Miller", "Mary", "Smith"), false);
  assert.equal(csvNameMatches("Mary Ann Miller", "", "Mill"), false);
});
