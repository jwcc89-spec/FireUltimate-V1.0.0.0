import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "./permissions.mjs";
import { PIN_LOCK_MINUTES, hashPin, pinFormatError, registerPinRoutes, verifySigningPin } from "./pin.mjs";

function createFakePrisma(users) {
  const tables = { user: users, accountAuditLog: [] };
  const matches = (row, where = {}) => Object.entries(where).every(([key, value]) => row[key] === value);
  const model = (name) => ({
    findFirst: async ({ where }) => tables[name].find((row) => matches(row, where)) ?? null,
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      for (const row of rows) Object.assign(row, data);
      return { count: rows.length };
    },
    create: async ({ data }) => {
      tables[name].push(data);
      return data;
    },
  });
  return { tables, user: model("user"), accountAuditLog: model("accountAuditLog") };
}

const member = (overrides = {}) => ({
  id: "u1",
  tenantId: "tenantA",
  username: "alice",
  role: "user",
  passwordHash: "password-ok",
  pinHash: null,
  pinSetAt: null,
  pinFailedAttempts: 0,
  pinLockedUntil: null,
  ...overrides,
});

test("PIN format: 4 to 6 digits, not one digit repeated", () => {
  assert.equal(pinFormatError("2580"), null);
  assert.equal(pinFormatError("258013"), null);
  assert.match(pinFormatError("123"), /4 to 6 digits/);
  assert.match(pinFormatError("1234567"), /4 to 6 digits/);
  assert.match(pinFormatError("12a4"), /4 to 6 digits/);
  assert.match(pinFormatError("0000"), /same digit/);
});

test("the stored hash never equals the PIN and the right PIN verifies", async () => {
  const hash = await hashPin("2580");
  assert.notEqual(hash, "2580");
  assert.equal(hash.includes("2580"), false);
  const prisma = createFakePrisma([member({ pinHash: hash, pinFailedAttempts: 2 })]);
  assert.deepEqual(await verifySigningPin(prisma, { tenantId: "tenantA", userId: "u1", pin: "2580" }), { ok: true });
  assert.equal(prisma.tables.user[0].pinFailedAttempts, 0);
});

test("five wrong PINs lock for 15 minutes, then a fresh count starts", async () => {
  const prisma = createFakePrisma([member({ pinHash: await hashPin("2580") })]);
  const now = new Date("2026-12-23T14:00:00.000Z");
  const tryPin = (pin, at = now) => verifySigningPin(prisma, { tenantId: "tenantA", userId: "u1", pin, now: at });
  for (let left = 4; left >= 1; left -= 1) {
    const result = await tryPin("1111");
    assert.equal(result.reason, "wrong");
    assert.match(result.message, new RegExp(`${left} tr`));
  }
  const locked = await tryPin("1111");
  assert.equal(locked.reason, "locked");
  assert.match(locked.message, /Try again in 15 minutes/);
  assert.equal(prisma.tables.user[0].pinLockedUntil.getTime(), now.getTime() + PIN_LOCK_MINUTES * 60_000);
  assert.equal(prisma.tables.accountAuditLog[0].action, "pin-locked");
  // Even the right PIN is refused while locked.
  assert.equal((await tryPin("2580", new Date(now.getTime() + 60_000))).reason, "locked");
  const later = new Date(now.getTime() + 16 * 60_000);
  assert.match((await tryPin("1111", later)).message, /4 tries left/);
  assert.deepEqual(await tryPin("2580", later), { ok: true });
});

test("a member with no PIN, or from another department, cannot sign", async () => {
  const prisma = createFakePrisma([member(), member({ id: "u2", pinHash: await hashPin("2580") })]);
  assert.equal((await verifySigningPin(prisma, { tenantId: "tenantA", userId: "u1", pin: "2580" })).reason, "not-set");
  assert.equal((await verifySigningPin(prisma, { tenantId: "tenantB", userId: "u2", pin: "2580" })).reason, "not-set");
});

test("PIN routes: reset needs users.manage; own PIN needs only sign-in", () => {
  assert.equal(permissionForRequest("POST", "/api/users/u1/reset-pin"), "users.manage");
  assert.equal(permissionForRequest("GET", "/api/auth/pin"), null);
  assert.equal(permissionForRequest("POST", "/api/auth/pin"), null);
});

test("set own PIN needs the password; admin reset clears it and stays in the department", async () => {
  const users = [
    member(),
    member({ id: "admin1", username: "boss", role: "admin" }),
    member({ id: "b1", tenantId: "tenantB", username: "bob" }),
  ];
  const prisma = createFakePrisma(users);
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant") };
    const who = users.find((user) => user.id === request.get("x-user"));
    request.auth = { userId: who.id, username: who.username, role: who.role };
    next();
  });
  registerPinRoutes(app, prisma, { verifyPassword: async (plain, stored) => stored === `password-${plain}` });
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const call = async (method, path, { user = "u1", tenant = "tenantA", body } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": user },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  try {
    assert.equal((await call("GET", "/api/auth/pin")).json.data.isSet, false);
    assert.equal((await call("POST", "/api/auth/pin", { body: { currentPassword: "bad", pin: "2580" } })).status, 401);
    assert.equal((await call("POST", "/api/auth/pin", { body: { currentPassword: "ok", pin: "12" } })).status, 400);
    const saved = await call("POST", "/api/auth/pin", { body: { currentPassword: "ok", pin: "2580" } });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.data.isSet, true);
    assert.equal(JSON.stringify(saved.json).includes("2580"), false);
    assert.notEqual(users[0].pinHash, "2580");
    assert.equal(JSON.stringify(prisma.tables.accountAuditLog).includes("2580"), false);

    assert.equal((await call("POST", "/api/users/u1/reset-pin", { user: "b1", tenant: "tenantB" })).status, 404);
    assert.notEqual(users[0].pinHash, null);
    assert.equal((await call("POST", "/api/users/admin1/reset-pin", { user: "u1" })).status, 403);
    const reset = await call("POST", "/api/users/u1/reset-pin", { user: "admin1" });
    assert.equal(reset.status, 200);
    assert.equal(users[0].pinHash, null);
    assert.equal(prisma.tables.accountAuditLog.at(-1).action, "reset-pin");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
