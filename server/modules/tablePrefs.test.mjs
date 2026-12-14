import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { readPrefs, register } from "./tablePrefs.mjs";

/** In-memory stand-in for the Prisma calls the table view routes make. */
function createFakePrisma() {
  const rows = [];
  const sameKey = (row, key) => row.tenantId === key.tenantId && row.userId === key.userId && row.tableId === key.tableId;
  return {
    rows,
    userTablePreference: {
      findUnique: async ({ where }) => rows.find((row) => sameKey(row, where.tenantId_userId_tableId)) ?? null,
      upsert: async ({ where, create, update }) => {
        const row = rows.find((entry) => sameKey(entry, where.tenantId_userId_tableId));
        if (row) return Object.assign(row, update);
        rows.push({ ...create });
        return create;
      },
      deleteMany: async ({ where }) => {
        const before = rows.length;
        for (let index = rows.length - 1; index >= 0; index -= 1) {
          if (sameKey(rows[index], where)) rows.splice(index, 1);
        }
        return { count: before - rows.length };
      },
    },
  };
}

async function startServer() {
  const prisma = createFakePrisma();
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const user = request.get("x-user");
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: user === "none" ? "" : user || "alice", username: user || "alice", role: "user" };
    next();
  });
  register(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { tenant = "tenantA", user = "alice", body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": user },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

const VIEW = {
  order: ["date", "number"],
  widths: { date: 140 },
  visibility: { number: false, address: true },
  fieldFilters: { status: { value: "Draft" }, date: { range: "last30" } },
};

test("table views are open to any signed-in member", () => {
  assert.equal(permissionForRequest("GET", "/api/table-prefs/ems-reports"), null);
  assert.equal(permissionForRequest("PUT", "/api/table-prefs/ems-reports"), null);
  assert.equal(permissionForRequest("DELETE", "/api/table-prefs/ems-reports"), null);
});

test("a view saves per member and comes back the next time", async () => {
  const { call, close } = await startServer();
  try {
    assert.equal((await call("GET", "/api/table-prefs/ems-reports")).json.data.prefs, null);
    const saved = await call("PUT", "/api/table-prefs/ems-reports", { body: VIEW });
    assert.equal(saved.status, 200);
    assert.deepEqual((await call("GET", "/api/table-prefs/ems-reports")).json.data.prefs, VIEW);
    // Bob and another table are not touched by Alice's save.
    assert.equal((await call("GET", "/api/table-prefs/ems-reports", { user: "bob" })).json.data.prefs, null);
    assert.equal((await call("GET", "/api/table-prefs/neris-incidents")).json.data.prefs, null);
    const reset = await call("DELETE", "/api/table-prefs/ems-reports");
    assert.equal(reset.json.data.prefs, null);
    assert.equal((await call("GET", "/api/table-prefs/ems-reports")).json.data.prefs, null);
  } finally {
    await close();
  }
});

test("another department never sees this department's views", async () => {
  const { prisma, call, close } = await startServer();
  try {
    await call("PUT", "/api/table-prefs/ems-reports", { body: VIEW });
    assert.equal((await call("GET", "/api/table-prefs/ems-reports", { tenant: "tenantB" })).json.data.prefs, null);
    await call("DELETE", "/api/table-prefs/ems-reports", { tenant: "tenantB" });
    assert.equal(prisma.rows.length, 1);
    assert.equal(prisma.rows[0].tenantId, "tenantA");
  } finally {
    await close();
  }
});

test("a sign-in without a user id cannot save, and bad table names are refused", async () => {
  const { call, close } = await startServer();
  try {
    assert.equal((await call("PUT", "/api/table-prefs/ems-reports", { user: "none", body: VIEW })).status, 400);
    assert.equal((await call("GET", "/api/table-prefs/ems-reports", { user: "none" })).json.data.prefs, null);
    assert.equal((await call("PUT", "/api/table-prefs/bad name!", { body: VIEW })).status, 400);
  } finally {
    await close();
  }
});

test("unknown keys, bad ranges and dates, and oversized values are cleaned out", () => {
  const cleaned = readPrefs({
    order: ["a", "", "b"],
    widths: { a: 5, b: 99999, c: "wide" },
    visibility: { a: true, b: "no" },
    fieldFilters: {
      x: { value: "y".repeat(500) },
      d: { range: "custom", from: "2026-12-01", to: "12/10/2026" },
      e: { range: "drop table" },
      empty: { value: "   " },
    },
    filters: [{ columnId: "x", operator: "contains", value: "old shape" }],
    secret: "ignored",
  });
  assert.deepEqual(cleaned.order, ["a", "b"]);
  assert.deepEqual(cleaned.widths, { a: 40, b: 2000 });
  assert.deepEqual(cleaned.visibility, { a: true });
  assert.equal(cleaned.fieldFilters.x.value.length, 200);
  assert.deepEqual(cleaned.fieldFilters.d, { range: "custom", from: "2026-12-01" });
  assert.deepEqual(Object.keys(cleaned.fieldFilters), ["x", "d"]);
  assert.equal("filters" in cleaned, false);
  assert.equal("secret" in cleaned, false);
  assert.deepEqual(readPrefs("nonsense"), {});
});
