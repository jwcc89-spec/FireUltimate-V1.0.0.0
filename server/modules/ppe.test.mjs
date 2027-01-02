import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { register, dueDates, retirementDate } from "./ppe.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";
import { permissionForRequest } from "../auth/permissions.mjs";

test("ppe health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/ppe", module: "ppe", view: "ppe.view", manage: "ppe.manage" }));

test("members may record a PPE check; listing stays view and edits stay manage", () => {
  assert.equal(permissionForRequest("POST", "/api/ppe/events"), "ppe.view");
  assert.equal(permissionForRequest("POST", "/api/ppe/items"), "ppe.manage");
});

test("retirement is manufacture date plus the type years; due dates follow the type intervals", () => {
  const made = new Date("2017-06-15T00:00:00.000Z");
  assert.equal(retirementDate(made, 10), "2027-06-15");
  const due = dueDates(
    { manufactureDate: made, inServiceDate: made, createdAt: made },
    { routineInspectionMonths: 6, advancedInspectionMonths: 12, advancedCleaningMonths: 12, retirementYears: 10 },
    [{ kind: "routine_inspection", occurredAt: new Date("2026-07-01T12:00:00.000Z") }],
    new Date("2027-01-01T12:00:00.000Z"),
  );
  assert.equal(due.routineDue, "2027-01-01");
  assert.equal(due.retirementDate, "2027-06-15");
});

function createFakePrisma() {
  const tables = {
    ppeType: [],
    ppeItem: [],
    ppeEvent: [],
    user: [],
    personnelDetails: [],
    departmentDetails: [],
    notification: [],
  };
  let nextId = 1;
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (expected && typeof expected === "object" && !(expected instanceof Date) && "in" in expected) return expected.in.includes(row[key]);
      return row[key] === expected;
    });
  const model = (name) => ({
    findMany: async ({ where, distinct } = {}) => {
      let rows = tables[name].filter((row) => matches(row, where ?? {}));
      if (distinct?.[0]) {
        const seen = new Set();
        rows = rows.filter((row) => {
          const key = row[distinct[0]];
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      return rows;
    },
    findFirst: async ({ where } = {}) => tables[name].find((row) => matches(row, where ?? {})) ?? null,
    findUnique: async ({ where } = {}) => tables[name].find((row) => matches(row, where ?? {})) ?? null,
    create: async ({ data }) => {
      if (name === "ppeType" && tables.ppeType.some((row) => row.tenantId === data.tenantId && row.name === data.name)) {
        throw Object.assign(new Error("unique"), { code: "P2002" });
      }
      const row = {
        id: `id${nextId++}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        active: true,
        manufacturer: "",
        model: "",
        serial: "",
        size: "",
        incidentNumber: "",
        note: "",
        userName: "",
        status: "in_service",
        detailsJson: {},
        payloadJson: { userFullNames: {} },
        ...data,
      };
      tables[name].push(row);
      return row;
    },
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      for (const row of rows) Object.assign(row, data);
      return { count: rows.length };
    },
    deleteMany: async ({ where } = {}) => {
      const keep = tables[name].filter((row) => !matches(row, where ?? {}));
      const count = tables[name].length - keep.length;
      tables[name].length = 0;
      tables[name].push(...keep);
      return { count };
    },
  });
  const prisma = { tables };
  for (const name of Object.keys(tables)) prisma[name] = model(name);
  return prisma;
}

async function startServer() {
  const prisma = createFakePrisma();
  prisma.tables.user.push({ id: "u1", tenantId: "tenantA", username: "alex" });
  prisma.tables.user.push({ id: "u2", tenantId: "tenantB", username: "blair" });
  prisma.tables.personnelDetails.push({ tenantId: "tenantA", userId: "u1", firstName: "Alex", lastName: "Demo", detailsJson: { station: "Station 1" } });
  prisma.tables.departmentDetails.push({ tenantId: "tenantA", payloadJson: { userFullNames: { alex: "Alex Demo" } } });
  prisma.tables.departmentDetails.push({ tenantId: "tenantB", payloadJson: { userFullNames: { blair: "Blair Demo" } } });
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: request.get("x-user") || "u1", username: "alex" };
    next();
  });
  register(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const call = async (method, path, { tenant = "tenantA", body } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": "u1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json().catch(() => null) };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("a coat stores userName, shows 2027 retirement, and a routine check moves the due date 6 months", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const overview = await call("GET", "/api/ppe");
    const coat = overview.json.data.types.find((type) => type.name === "Coat");
    assert.ok(coat);
    assert.equal(coat.routineInspectionMonths, 6);
    assert.equal(coat.advancedInspectionMonths, 12);
    assert.equal(coat.advancedCleaningMonths, 12);
    assert.equal(coat.retirementYears, 10);

    const created = await call("POST", "/api/ppe/items", {
      body: { userId: "u1", ppeTypeId: coat.id, manufactureDate: "2017-03-01", inServiceDate: "2017-03-01" },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.userName, "Alex Demo");
    assert.equal(created.json.data.retirementDate, "2027-03-01");
    assert.equal(prisma.tables.ppeItem[0].userName, "Alex Demo");

    const due = await call("GET", "/api/ppe/due");
    assert.equal(due.json.data.length, 1);

    const checked = await call("POST", "/api/ppe/events", { body: { itemId: created.json.data.id, kind: "routine_inspection" } });
    assert.equal(checked.status, 201);
    const after = new Date();
    after.setUTCMonth(after.getUTCMonth() + 6);
    assert.equal(checked.json.data.routineDue, after.toISOString().slice(0, 10));

    const other = await call("GET", "/api/ppe", { tenant: "tenantB" });
    assert.equal(other.json.data.items.length, 0);
  } finally {
    await close();
  }
});
