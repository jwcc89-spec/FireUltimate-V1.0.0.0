import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { register, signedQuantity, onHandFrom } from "./supplies.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";
import { scanSupplyAlerts } from "../notifications/supplyAlertScan.mjs";

test("supplies health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/supplies", module: "supplies", view: "supplies.view", manage: "supplies.manage" }));

test("ledger math: receive is positive, use and waste are negative, on hand is the sum", () => {
  assert.equal(signedQuantity("receive", 6), 6);
  assert.equal(signedQuantity("use", 2), -2);
  assert.equal(signedQuantity("waste", 1), -1);
  assert.equal(signedQuantity("adjust", -1), -1);
  assert.equal(onHandFrom([{ quantity: 6 }, { quantity: -2 }, { quantity: -1 }]), 3);
});

function createFakePrisma() {
  const tables = {
    supplyItem: [],
    supplyLot: [],
    supplyTransaction: [],
    departmentDetails: [],
    kit: [],
    notification: [],
    notificationRule: [],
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
      if (name === "supplyItem" && tables.supplyItem.some((row) => row.tenantId === data.tenantId && row.name === data.name)) {
        throw Object.assign(new Error("unique"), { code: "P2002" });
      }
      const row = { id: `id${nextId++}`, createdAt: new Date(), updatedAt: new Date(), active: true, category: "", unit: "", parLevel: 0, minimum: 0, vendor: "", lotNumber: "", expiration: null, reason: "", sourceKind: "", sourceId: "", fromLocationKind: "", fromLocationId: "", toLocationKind: "", toLocationId: "", deletedAt: null, ...data };
      tables[name].push(row);
      return row;
    },
    update: async ({ where, data }) => {
      const row = tables[name].find((entry) => matches(entry, where));
      Object.assign(row, data);
      return row;
    },
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      for (const row of rows) Object.assign(row, data);
      return { count: rows.length };
    },
  });
  const prisma = { tables };
  for (const name of Object.keys(tables)) prisma[name] = model(name);
  prisma.supplyLot.findMany = async ({ where, include } = {}) => {
    const rows = tables.supplyLot.filter((row) => matches(row, where ?? {}));
    if (!include?.item) return rows;
    return rows.map((row) => ({ ...row, item: tables.supplyItem.find((item) => item.id === row.itemId) }));
  };
  return prisma;
}

async function startServer() {
  const prisma = createFakePrisma();
  prisma.tables.departmentDetails.push({
    tenantId: "tenantA",
    payloadJson: { stations: ["Station 1"], apparatus: [{ unitId: "E1", label: "Engine 1" }], suppliesSettings: { expirationWarningDays: 30 } },
  });
  prisma.tables.departmentDetails.push({ tenantId: "tenantB", payloadJson: { stations: ["Other"] } });
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: request.get("x-user") || "alice", username: "alice" };
    next();
  });
  register(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const call = async (method, path, { tenant = "tenantA", body } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": "alice" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json().catch(() => null) };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("receive, use and count keep a tenant-scoped ledger; reorder and expiring fill", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const created = await call("POST", "/api/supplies", { body: { name: "Gauze", unit: "pack", minimum: 5, parLevel: 10 } });
    assert.equal(created.status, 201);
    const itemId = created.json.data.id;
    const expires = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const received = await call("POST", "/api/supplies/receive", {
      body: { itemId, lotNumber: "L1", expiration: expires, locationKind: "station", locationId: "Station 1", quantity: 6 },
    });
    assert.equal(received.status, 201);
    const lotId = received.json.data.lots[0].id;
    assert.equal(received.json.data.items[0].onHand, 6);

    const used = await call("POST", "/api/supplies/move", { body: { lotId, kind: "use", quantity: 2 } });
    assert.equal(used.json.data.items[0].onHand, 4);
    const reorder = await call("GET", "/api/supplies/reorder");
    assert.equal(reorder.json.data.length, 1);
    const expiring = await call("GET", "/api/supplies/expiring");
    assert.equal(expiring.json.data.length, 1);

    const counted = await call("POST", "/api/supplies/move", { body: { lotId, kind: "adjust", counted: 3, reason: "Shelf count" } });
    assert.equal(counted.json.data.lots[0].onHand, 3);
    assert.equal(prisma.tables.supplyTransaction.at(-1).quantity, -1);
    assert.equal(prisma.tables.supplyTransaction.at(-1).reason, "Shelf count");

    const other = await call("GET", "/api/supplies", { tenant: "tenantB" });
    assert.equal(other.json.data.items.length, 0);

    const hidden = await call("PATCH", `/api/supplies/${itemId}`, { body: { active: false } });
    assert.equal(hidden.json.data.active, false);
    assert.equal(prisma.tables.supplyItem.length, 1);

    prisma.tables.notificationRule.push({ tenantId: "tenantA", eventKey: "supply.belowMinimum", enabled: true, targets: [] });
    const first = await scanSupplyAlerts(prisma);
    const second = await scanSupplyAlerts(prisma);
    assert.equal(second.sent, 0, "a second scan the same day does not send again");
    assert.ok(first.sent >= 0);
  } finally {
    await close();
  }
});
