import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { DEFAULT_INSPECTION_SECTIONS } from "./inspectionDefaults.mjs";
import { register as registerInspections } from "./inspections.mjs";
import { register as registerMaintenance } from "./maintenance.mjs";
import { register as registerParts } from "./parts.mjs";

/** In-memory stand-in for the Prisma calls the inspection and maintenance routes make. */
function createFakePrisma() {
  const tables = {
    maintenanceRecord: [],
    maintenanceType: [],
    vendor: [],
    maintenanceCost: [],
    pmSchedule: [],
    equipment: [],
    apparatusInventory: [],
    comment: [],
    checklistTemplate: [],
    checklistTemplateVersion: [],
    checklistSubmission: [],
    checklistAssignment: [],
    kit: [],
    controlledSettings: [],
    controlledEvent: [],
    controlledEventLine: [],
    controlledLot: [],
    controlledDrug: [],
    part: [],
    partTransaction: [],
    user: [],
  };
  let nextId = 1;
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (expected === null) return row[key] == null;
      if (expected && typeof expected === "object" && "startsWith" in expected) {
        return String(row[key] ?? "").startsWith(expected.startsWith);
      }
      if (expected && typeof expected === "object" && "in" in expected) return expected.in.includes(row[key]);
      if (expected && typeof expected === "object" && "not" in expected) return row[key] !== expected.not;
      return row[key] === expected;
    });
  const sortRows = (rows, orderBy) => {
    const first = Array.isArray(orderBy) ? orderBy[0] : orderBy;
    if (!first) return rows;
    const [key, direction] = Object.entries(first)[0];
    const value = (row) => (row[key] instanceof Date ? row[key].toISOString() : String(row[key] ?? ""));
    return [...rows].sort((a, b) => value(a).localeCompare(value(b)) * (direction === "desc" ? -1 : 1));
  };
  const withIncludes = (name, row, include) => {
    if (!row || !include || name !== "maintenanceRecord") return row;
    return {
      ...row,
      type: tables.maintenanceType.find((entry) => entry.id === row.typeId) ?? null,
      vendor: tables.vendor.find((entry) => entry.id === row.vendorId) ?? null,
      costs: tables.maintenanceCost.filter((cost) => cost.recordId === row.id && cost.deletedAt == null),
    };
  };
  const insert = (name, data) => {
    const now = new Date(Date.now() + nextId);
    const row = { id: `id${nextId++}`, deletedAt: null, createdAt: now, updatedAt: now, ...data };
    tables[name].push(row);
    return row;
  };
  const model = (name) => ({
    findMany: async ({ where, orderBy, include } = {}) =>
      sortRows(tables[name].filter((row) => matches(row, where)), orderBy).map((row) => withIncludes(name, row, include)),
    findFirst: async ({ where, orderBy, include } = {}) =>
      withIncludes(name, sortRows(tables[name].filter((row) => matches(row, where)), orderBy)[0] ?? null, include),
    count: async ({ where } = {}) => tables[name].filter((row) => matches(row, where)).length,
    create: async ({ data, include }) => {
      if (name === "checklistTemplate" && tables[name].some((row) => row.tenantId === data.tenantId && row.name === data.name)) {
        throw Object.assign(new Error("unique"), { code: "P2002" });
      }
      const { costs, ...rest } = data;
      const row = insert(name, rest);
      for (const cost of costs?.create ?? []) insert("maintenanceCost", { ...cost, recordId: row.id });
      return withIncludes(name, row, include);
    },
    createMany: async ({ data }) => {
      for (const entry of data) insert(name, entry);
      return { count: data.length };
    },
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      for (const row of rows) Object.assign(row, data, { updatedAt: new Date() });
      return { count: rows.length };
    },
  });
  const prisma = {
    tables,
    rolePermission: { findUnique: async () => null },
    departmentDetails: { findUnique: async () => ({ payloadJson: {} }) },
  };
  for (const name of Object.keys(tables)) prisma[name] = model(name);
  prisma.$transaction = async (work) => work(prisma);
  return prisma;
}

async function startServer() {
  const prisma = createFakePrisma();
  const app = express();
  app.use(express.json({ limit: "4mb" }));
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: request.get("x-user"), username: request.get("x-user"), role: request.get("x-role") };
    next();
  });
  registerMaintenance(app, prisma);
  registerParts(app, prisma);
  registerInspections(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { tenant = "tenantA", user = "alice", role = "user", body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": user, "x-role": role },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("inspections seed the default checklist and stay inside the department", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const template = await call("GET", "/api/inspections/template");
    assert.equal(template.json.data.sections.length, 8);
    assert.equal(template.json.data.sections[5].defaultNa, true);
    await call("GET", "/api/inspections/template");
    assert.equal(prisma.tables.checklistTemplate.filter((row) => row.tenantId === "tenantA").length, 1);

    const types = await call("GET", "/api/maintenance/types");
    const deficiency = types.json.data.find((type) => type.name === "Deficiency");
    const record = await call("POST", "/api/maintenance/records", {
      body: { assets: [{ ref: "E1", label: "Engine 1" }], typeId: deficiency.id, description: "Left mirror cracked" },
    });
    const mirrorItem = DEFAULT_INSPECTION_SECTIONS[3].items[1].id;
    const otherDeptRecord = await call("POST", "/api/maintenance/records", { tenant: "tenantB", body: { description: "x" } });

    const missing = await call("POST", "/api/inspections", { body: { subjectRef: "E1", completedOn: "2026-11-25" } });
    assert.equal(missing.status, 400);
    const noReadings = await call("POST", "/api/inspections", {
      body: { subjectRef: "E1", completedOn: "2026-11-25", completedByName: "Alice Adams", details: { officer: "Lt. Brown" } },
    });
    assert.equal(noReadings.status, 400);
    assert.match(noReadings.json.message, /Station, Mileage, Engine Hours, Pump Hours/);

    const inspectionBody = (engine2) => ({
      subjectRef: "E1",
      completedOn: "2026-11-25",
      completedByName: "Alice Adams",
      results: {
        [mirrorItem]: { result: "X", recordId: record.json.data.id },
        "engine-1": { result: "OK" },
        "engine-2": engine2,
        "made-up": { result: "OK" },
        "engine-3": { result: "maybe" },
      },
      details: { officer: "Lt. Brown", station: "Station 1", readings: { mileage: 45300, engineHours: 3370, pumpHours: 812 } },
    });
    const noWorkOrder = await call("POST", "/api/inspections", {
      body: inspectionBody({ result: "X", recordId: otherDeptRecord.json.data.id }),
    });
    assert.equal(noWorkOrder.status, 400);
    assert.match(noWorkOrder.json.message, /Finish the work order for: Coolant level/);

    const saved = await call("POST", "/api/inspections", {
      body: inspectionBody({ result: "X", recordId: otherDeptRecord.json.data.id, workOrder: { description: "Low coolant" } }),
    });
    assert.equal(saved.status, 201);
    assert.match(saved.json.data.submissionNumber, /^INS-\d{2}-0001$/);
    assert.equal(saved.json.data.repairCount, 2);
    assert.deepEqual(Object.keys(saved.json.data.results).sort(), ["body-2", "engine-1", "engine-2"]);
    assert.notEqual(saved.json.data.results["engine-2"].recordId, "");
    assert.notEqual(saved.json.data.results["engine-2"].recordId, otherDeptRecord.json.data.id);

    const list = await call("GET", "/api/inspections");
    assert.equal(list.json.data.length, 1);
    assert.deepEqual((await call("GET", "/api/inspections", { tenant: "tenantB" })).json.data, []);
    assert.equal((await call("GET", `/api/inspections/${saved.json.data.id}`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("GET", `/api/inspections/${saved.json.data.id}`)).json.data.sections.length, 8);

    const open = await call("GET", "/api/inspections/open-deficiencies?unit=E1");
    assert.equal(open.json.data.byItem[mirrorItem].recordId, record.json.data.id);
    assert.equal(open.json.data.deficiencies.length, 2);

    const status = await call("GET", "/api/maintenance/apparatus-status");
    assert.equal(status.json.data.find((unit) => unit.unitId === "E1").readings.engineHours, 3370);

    const lower = await call("POST", "/api/inspections", {
      body: {
        subjectRef: "E1",
        completedOn: "2026-05-02",
        completedByName: "Alice Adams",
        results: {},
        details: { officer: "Lt. Brown", station: "Station 1", readings: { mileage: 45000, engineHours: 3370, pumpHours: 812 } },
      },
    });
    assert.equal(lower.status, 400);
    assert.match(lower.json.message, /Mileage \(last 45,300\)/);

    await call("PATCH", `/api/maintenance/records/${record.json.data.id}`, {
      user: "chief",
      role: "admin",
      body: { status: "Completed", performedByName: "Alice Adams", readings: { mileage: 45300, engineHours: 3370 } },
    });
    const afterFix = await call("GET", "/api/inspections/open-deficiencies?unit=E1");
    assert.deepEqual(Object.keys(afterFix.json.data.byItem), ["engine-2"]);
  } finally {
    await close();
  }
});

test("parts stock goes up when received and down when used on a record", async () => {
  const { call, close } = await startServer();
  try {
    const vendor = await call("POST", "/api/maintenance/vendors", { role: "admin", body: { name: "Midwest Fire" } });
    const part = await call("POST", "/api/maintenance/parts", {
      body: { partNumber: "LF-9009", description: "Oil filter", vendorId: vendor.json.data.id, unitCost: "18.5", reorderLevel: 2 },
    });
    assert.equal(part.status, 201);
    assert.equal(part.json.data.onHand, 0);
    const partId = part.json.data.id;

    const crossVendor = await call("POST", "/api/maintenance/parts", {
      tenant: "tenantB",
      body: { partNumber: "x", vendorId: vendor.json.data.id },
    });
    assert.equal(crossVendor.status, 400);

    const received = await call("POST", `/api/maintenance/parts/${partId}/stock`, {
      role: "admin",
      body: { kind: "received", quantity: 10, unitCost: 20 },
    });
    assert.equal(received.json.data.onHand, 10);
    assert.equal(received.json.data.unitCost, 20);
    assert.equal(
      (await call("POST", `/api/maintenance/parts/${partId}/stock`, { role: "admin", body: { kind: "received", quantity: -3 } })).status,
      400,
    );

    const record = await call("POST", "/api/maintenance/records", {
      body: { assets: [{ ref: "E1", label: "Engine 1" }], description: "Oil change", parts: [{ partId, quantity: 1 }] },
    });
    assert.equal(record.status, 201);
    assert.deepEqual(record.json.data.parts.map((entry) => [entry.partNumber, entry.quantity, entry.unitCost]), [["LF-9009", 1, 20]]);
    let parts = (await call("GET", "/api/maintenance/parts")).json.data;
    assert.equal(parts[0].onHand, 9);

    const edited = await call("PATCH", `/api/maintenance/records/${record.json.data.id}`, {
      body: { parts: [{ partId, quantity: 2 }] },
    });
    assert.equal(edited.json.data.parts[0].quantity, 2);
    parts = (await call("GET", "/api/maintenance/parts")).json.data;
    assert.equal(parts[0].onHand, 8);

    const otherDept = await call("POST", "/api/maintenance/records", {
      tenant: "tenantB",
      body: { description: "x", parts: [{ partId, quantity: 1 }] },
    });
    assert.equal(otherDept.status, 400);
    assert.deepEqual((await call("GET", "/api/maintenance/parts", { tenant: "tenantB" })).json.data, []);
    assert.equal(
      (await call("POST", `/api/maintenance/parts/${partId}/stock`, { tenant: "tenantB", role: "admin", body: { quantity: 5 } })).status,
      404,
    );
  } finally {
    await close();
  }
});

test("inspection and parts routes map to the right permissions", () => {
  assert.equal(permissionForRequest("POST", "/api/maintenance/parts"), "maintenance.manage");
  assert.equal(permissionForRequest("PATCH", "/api/maintenance/parts/abc"), "maintenance.manage");
  assert.equal(permissionForRequest("POST", "/api/maintenance/parts/abc/stock"), "maintenance.manage");
  assert.equal(permissionForRequest("GET", "/api/maintenance/parts/transactions"), null);
  assert.equal(permissionForRequest("GET", "/api/inspections"), null);
  assert.equal(permissionForRequest("POST", "/api/inspections"), "maintenance.submit");
  assert.equal(permissionForRequest("DELETE", "/api/inspections/abc"), "maintenance.manage");
  assert.equal(permissionForRequest("GET", "/api/inspections/templates"), null);
  assert.equal(permissionForRequest("POST", "/api/inspections/templates"), "maintenance.manage");
  assert.equal(permissionForRequest("PATCH", "/api/inspections/templates/abc"), "maintenance.manage");
  assert.equal(permissionForRequest("DELETE", "/api/inspections/templates/abc"), "maintenance.manage");
});

test("the seeded template is renamed Default Engine Inspection and keeps its versions", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.tables.checklistTemplate.push({
      id: "legacy",
      tenantId: "tenantA",
      name: "Engine / Truck Apparatus Inspection",
      subjectKind: "apparatus",
      isSystem: true,
      enabled: true,
      deletedAt: null,
    });
    prisma.tables.checklistTemplateVersion.push({ id: "v1", tenantId: "tenantA", templateId: "legacy", version: 1, itemsJson: DEFAULT_INSPECTION_SECTIONS });
    const list = await call("GET", "/api/inspections/templates");
    assert.equal(list.json.data.length, 1);
    assert.equal(list.json.data[0].name, "Default Engine Inspection");
    assert.equal(list.json.data[0].version, 1);
    assert.equal(list.json.data[0].header.readings.pumpHours, "required");
    assert.equal(prisma.tables.checklistTemplateVersion.length, 1);
  } finally {
    await close();
  }
});

test("an Ambulance template can drop pump hours; old inspections keep their wording; templates stay in the department", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const sections = [{ id: "s-cab", title: "Cab", items: [{ id: "i-seat", label: "Seat belts" }] }];
    const header = { readings: { mileage: "required", engineHours: "optional", pumpHours: "hidden", generatorHours: "hidden", aerialHours: "hidden" } };
    assert.equal((await call("POST", "/api/inspections/templates", { body: { name: "", sections } })).status, 400);
    assert.match(
      (await call("POST", "/api/inspections/templates", { body: { name: "X", sections: [{ ...sections[0], items: [{ id: "inv-1", label: "a" }] }] } })).json.message,
      /id the server cannot use/,
    );
    const apparatus = ["M1", "M2"];
    const created = await call("POST", "/api/inspections/templates", { body: { name: "Ambulance Inspection", apparatus, sections, header } });
    assert.equal(created.status, 201);
    const ambulance = created.json.data;
    assert.equal(ambulance.header.readings.pumpHours, "hidden");
    assert.deepEqual(ambulance.apparatus, apparatus);
    assert.equal((await call("POST", "/api/inspections/templates", { body: { name: "Ambulance Inspection", sections } })).status, 400);

    assert.equal((await call("GET", "/api/inspections/template?subjectRef=M1")).json.data.name, "Ambulance Inspection");
    assert.equal((await call("GET", "/api/inspections/template?subjectRef=E1")).json.data.name, "Default Engine Inspection");

    const base = { subjectRef: "M1", completedOn: "2026-12-23", completedByName: "Alice Adams", results: { "i-seat": { result: "OK" } } };
    const noMileage = await call("POST", "/api/inspections", {
      body: { ...base, details: { officer: "Lt", station: "Station 1", readings: {} } },
    });
    assert.match(noMileage.json.message, /required fields: Mileage\.$/);
    const saved = await call("POST", "/api/inspections", {
      body: { ...base, templateId: "ignored", details: { officer: "Lt", station: "Station 1", readings: { mileage: 100, pumpHours: 5 } } },
    });
    assert.equal(saved.status, 201);
    assert.equal(saved.json.data.templateId, ambulance.templateId);
    assert.equal(saved.json.data.details.readings.pumpHours, null);

    const same = await call("PATCH", `/api/inspections/templates/${ambulance.templateId}`, { body: { name: "Ambulance Inspection", apparatus, sections, header } });
    assert.equal(same.json.data.version, 1);
    const edited = await call("PATCH", `/api/inspections/templates/${ambulance.templateId}`, {
      body: { name: "Ambulance Inspection", apparatus, sections: [{ ...sections[0], items: [{ id: "i-seat", label: "Seat belts and harness" }] }], header },
    });
    assert.equal(edited.json.data.version, 2);
    const report = await call("GET", `/api/inspections/${saved.json.data.id}`);
    assert.equal(report.json.data.sections[0].items[0].label, "Seat belts");
    assert.equal(report.json.data.header.readings.pumpHours, "hidden");

    const rescue = await call("POST", "/api/inspections/templates", { body: { name: "Rescue Inspection", apparatus: ["M2"], sections, header } });
    const listed = (await call("GET", "/api/inspections/templates")).json.data;
    assert.deepEqual(listed.find((row) => row.name === "Ambulance Inspection").apparatus, ["M1"]);
    assert.deepEqual(listed.find((row) => row.name === "Rescue Inspection").apparatus, ["M2"]);
    await call("PATCH", `/api/inspections/templates/${ambulance.templateId}`, { body: { name: "Ambulance Inspection", enabled: false, apparatus: ["M1"], sections, header } });
    assert.equal((await call("GET", "/api/inspections/template?subjectRef=M1")).json.data.name, "Default Engine Inspection");
    assert.equal((await call("DELETE", `/api/inspections/templates/${rescue.json.data.templateId}`)).status, 200);
    assert.equal((await call("GET", "/api/inspections/template?subjectRef=M2")).json.data.name, "Default Engine Inspection");
    assert.equal((await call("GET", "/api/inspections/template?subjectRef=M1", { tenant: "tenantB" })).json.data.name, "Default Engine Inspection");

    const defaults = (await call("GET", "/api/inspections/templates")).json.data;
    const defaultTemplate = defaults.find((row) => row.isSystem);
    assert.equal(defaultTemplate.name, "Default Engine Inspection");
    assert.equal((await call("DELETE", `/api/inspections/templates/${defaultTemplate.templateId}`)).status, 400);

    assert.equal((await call("GET", `/api/inspections/template?templateId=${ambulance.templateId}`, { tenant: "tenantB" })).status, 400);
    assert.equal((await call("DELETE", `/api/inspections/templates/${ambulance.templateId}`, { tenant: "tenantB" })).status, 400);
    assert.equal((await call("GET", "/api/inspections/templates", { tenant: "tenantB" })).json.data.length, 1);
    assert.equal((await call("DELETE", `/api/inspections/templates/${ambulance.templateId}`)).status, 200);
    assert.equal(prisma.tables.checklistTemplate.find((row) => row.id === ambulance.templateId).deletedAt instanceof Date, true);
  } finally {
    await close();
  }
});

test("equipment on the inspected unit joins Special Equipment and keeps its own repair records", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const equipment = (id, tenantId, locationRef, status = "In Service") =>
      prisma.tables.equipment.push({ id, tenantId, name: `Saw ${id}`, serialNumber: "", locationRef, status, deletedAt: null });
    equipment("saw1", "tenantA", "E1");
    equipment("retired", "tenantA", "E1", "Retired");
    equipment("onT2", "tenantA", "T2");
    equipment("otherDept", "tenantB", "E1");

    const listed = await call("GET", "/api/inspections/unit-equipment?unit=E1");
    assert.deepEqual(listed.json.data, [{ id: "equipment-saw1", label: "Saw saw1", equipmentId: "saw1" }]);

    const types = await call("GET", "/api/maintenance/types");
    const deficiency = types.json.data.find((type) => type.name === "Deficiency");
    const repair = await call("POST", "/api/maintenance/records", {
      body: { assetKind: "equipment", assets: [{ kind: "equipment", ref: "saw1", label: "Saw saw1" }], typeId: deficiency.id, description: "Chain dull" },
    });
    assert.equal(repair.status, 201);

    const saved = await call("POST", "/api/inspections", {
      body: {
        subjectRef: "E1",
        completedOn: "2026-11-26",
        completedByName: "Alice Adams",
        details: { officer: "Lt. Brown", station: "Station 1", readings: { mileage: 1, engineHours: 1, pumpHours: 1 } },
        results: {
          "equipment-saw1": { result: "X", note: "", recordId: repair.json.data.id },
          "equipment-onT2": { result: "OK", note: "" },
        },
      },
    });
    assert.equal(saved.status, 201);
    assert.deepEqual(Object.keys(saved.json.data.results), ["equipment-saw1"]);

    const report = await call("GET", `/api/inspections/${saved.json.data.id}`);
    const special = report.json.data.sections.find((section) => section.id === "special");
    assert.equal(special.items.at(-1).id, "equipment-saw1");
    assert.equal(special.items.at(-1).equipmentId, "saw1");

    const open = await call("GET", "/api/inspections/open-deficiencies?unit=E1");
    assert.equal(open.json.data.byItem["equipment-saw1"].recordId, repair.json.data.id);
    assert.equal(open.json.data.byItem["equipment-saw1"].assetKind, "equipment");
    assert.deepEqual((await call("GET", "/api/inspections/unit-equipment?unit=E1", { tenant: "tenantB" })).json.data.map((item) => item.equipmentId), [
      "otherDept",
    ]);
  } finally {
    await close();
  }
});

test("an inspection can be saved as a draft and submitted later without required fields on the first save", async () => {
  const { call, close } = await startServer();
  try {
    const draft = await call("POST", "/api/inspections", {
      body: { subjectRef: "E1", draft: true, results: { "engine-1": { result: "OK", note: "" } }, details: {} },
    });
    assert.equal(draft.status, 201);
    assert.equal(draft.json.data.status, "Draft");

    const listed = await call("GET", "/api/inspections");
    assert.equal(listed.json.data.find((row) => row.id === draft.json.data.id).status, "Draft");

    const tooSoon = await call("PATCH", `/api/inspections/${draft.json.data.id}`, {
      body: {
        subjectRef: "E1",
        completedOn: "2026-11-26",
        completedByName: "Alice",
        draft: false,
        details: { officer: "Lt", station: "Station 1", readings: { mileage: 1, engineHours: 1, pumpHours: 1 } },
        results: {},
      },
    });
    // Submitting with no item results is allowed if none required by the form; form requires all answered on the client.
    assert.equal(tooSoon.status, 200);
    assert.equal(tooSoon.json.data.status, "Submitted");

    const locked = await call("PATCH", `/api/inspections/${draft.json.data.id}`, { body: { subjectRef: "E1", draft: true } });
    assert.equal(locked.status, 400);
  } finally {
    await close();
  }
});

const READINGS = { officer: "Lt. Brown", station: "Station 1", readings: { mileage: 50000, engineHours: 4000, pumpHours: 900 } };

test("compartment inventory is manager-only, stays in the department and adds rows to the unit's inspection", async () => {
  const { call, close } = await startServer();
  try {
    const layout = {
      unitRef: "E1",
      compartments: [
        {
          title: "Driver Side 1",
          subheaders: [
            { title: "Top Shelf", items: [{ label: "Halligan bar", quantity: 2 }, { label: "" }] },
            { title: "", items: [{ label: "Flat head axe" }] },
          ],
        },
      ],
    };
    assert.equal((await call("PUT", "/api/equipment/inventory", { body: layout })).status, 403);
    assert.equal(permissionForRequest("PUT", "/api/equipment/inventory"), "maintenance.manage");
    assert.equal(permissionForRequest("GET", "/api/equipment/inventory"), null);
    const noName = await call("PUT", "/api/equipment/inventory", {
      role: "admin",
      body: { unitRef: "E1", compartments: [{ title: "", subheaders: [{ title: "Shelf", items: [] }] }] },
    });
    assert.equal(noName.status, 400);

    const saved = await call("PUT", "/api/equipment/inventory", { role: "admin", body: layout });
    assert.equal(saved.status, 200);
    const [compartment] = saved.json.data.compartments;
    assert.equal(compartment.subheaders[0].items.length, 1);
    const halligan = compartment.subheaders[0].items[0];
    assert.equal(halligan.quantity, 2);
    assert.ok(halligan.id);

    const again = await call("PUT", "/api/equipment/inventory", { role: "admin", body: { unitRef: "E1", compartments: saved.json.data.compartments } });
    assert.equal(again.json.data.compartments[0].subheaders[0].items[0].id, halligan.id);
    assert.deepEqual((await call("GET", "/api/equipment/inventory?unit=E1", { tenant: "tenantB" })).json.data.compartments, []);

    const sections = (await call("GET", "/api/inspections/unit-inventory?unit=E1")).json.data;
    assert.equal(sections[0].title, "Driver Side 1");
    assert.deepEqual(sections[0].items[0], { id: `inv-${halligan.id}`, label: "Halligan bar (2)", group: "Top Shelf" });
    assert.equal(sections[0].items[1].group, undefined);

    const inspection = await call("POST", "/api/inspections", {
      body: {
        subjectRef: "E1",
        completedOn: "2026-12-17",
        completedByName: "Alice Adams",
        details: READINGS,
        results: { [`inv-${halligan.id}`]: { result: "OK" } },
      },
    });
    assert.equal(inspection.status, 201);
    assert.deepEqual(Object.keys(inspection.json.data.results), [`inv-${halligan.id}`]);

    await call("PUT", "/api/equipment/inventory", { role: "admin", body: { unitRef: "E1", compartments: [] } });
    const report = await call("GET", `/api/inspections/${inspection.json.data.id}`);
    assert.equal(report.json.data.sections.at(-1).title, "Driver Side 1");
  } finally {
    await close();
  }
});

test("Repair Needed and Repair Made file work orders with who, when and the inspection's readings", async () => {
  const { prisma, call, close } = await startServer();
  try {
    await call("GET", "/api/maintenance/types");
    const base = { subjectRef: "E1", completedOn: "2026-12-17", completedByName: "Alice Adams", details: READINGS };
    const first = await call("POST", "/api/inspections", {
      body: {
        ...base,
        results: {
          "engine-1": { result: "X", note: "", workOrder: { description: "Oil leak at pan", priority: "High", outOfService: true } },
          "engine-2": { result: "X", note: "", workOrder: { description: "Coolant low" } },
        },
      },
    });
    assert.equal(first.status, 201);
    const leakId = first.json.data.results["engine-1"].recordId;
    const leak = (await call("GET", `/api/maintenance/records/${leakId}`)).json.data;
    assert.equal(leak.status, "Open");
    assert.equal(leak.priority, "High");
    assert.equal(leak.outOfService, true);
    assert.equal(leak.typeName, "Deficiency");
    assert.match(leak.description, /^1\. Engine > Engine oil level: Oil leak at pan$/);
    assert.deepEqual(leak.openReadings, { mileage: 50000, engineHours: 4000, pumpHours: 900 });
    assert.equal(leak.completedReadings, null);
    assert.equal(leak.openedByName, "alice");
    assert.ok(leak.openedAt);
    assert.equal(leak.source.submissionNumber, first.json.data.submissionNumber);
    assert.match(leak.comments[0].body, /^Opened from inspection INS-\d{2}-0001 of E1 \(1\. Engine > Engine oil level\) by alice\. Readings at opening: Mileage 50,000/);

    const later = { ...base, details: { ...READINGS, readings: { mileage: 50100, engineHours: 4005, pumpHours: 901 } } };
    const incomplete = await call("POST", "/api/inspections", {
      body: { ...later, results: { "engine-2": { result: "O", workOrder: { problem: "Coolant low", repair: "Topped off" } } } },
    });
    assert.equal(incomplete.status, 400);
    assert.match(incomplete.json.message, /Finish the work order for: Coolant level/);

    const fixed = await call("POST", "/api/inspections", {
      body: {
        ...later,
        results: {
          "engine-1": { result: "X" },
          "engine-2": {
            result: "O",
            workOrder: { problem: "Coolant low", repair: "Topped off with 1 gal", performedBy: "Alice Adams", laborHours: 0.25, laborType: "Overtime" },
          },
        },
      },
    });
    assert.equal(fixed.status, 201);
    assert.equal(fixed.json.data.results["engine-1"].recordId, leakId);
    const made = (await call("GET", `/api/maintenance/records/${fixed.json.data.results["engine-2"].recordId}`)).json.data;
    assert.equal(made.status, "Draft");
    assert.equal(made.performedByName, "Alice Adams");
    assert.equal(made.completedDate, "");
    assert.deepEqual(made.laborHours, [
      {
        personName: "Alice Adams",
        workDate: "2026-12-17",
        hours: 0.25,
        laborType: "Overtime",
        note: `Repair made during inspection ${fixed.json.data.submissionNumber}`,
      },
    ]);
    assert.equal(made.completedReadings, null);
    assert.match(made.description, /Repair made: Topped off with 1 gal/);
    assert.match(made.comments[0].body, /Saved as Draft until a cost, a part and an attachment are added/);
    const coolantId = first.json.data.results["engine-2"].recordId;
    const coolant = (await call("GET", `/api/maintenance/records/${coolantId}`)).json.data;
    assert.equal(coolant.status, "Open");
    assert.match(coolant.comments.at(-1).body, /reported this repaired during inspection INS-\d{2}-0002/);
    assert.equal(prisma.tables.maintenanceRecord.filter((row) => row.tenantId === "tenantA").length, 3);
  } finally {
    await close();
  }
});

test("records keep opening readings and add completion readings that can't go below them", async () => {
  const { call, close } = await startServer();
  try {
    await call("POST", "/api/inspections", {
      body: { subjectRef: "E1", completedOn: "2026-12-17", completedByName: "Alice", details: READINGS, results: {} },
    });
    const created = await call("POST", "/api/maintenance/records", {
      body: { assets: [{ ref: "E1", label: "Engine 1" }], description: "Brake squeal" },
    });
    assert.deepEqual(created.json.data.openReadings, { mileage: 50000, engineHours: 4000, pumpHours: 900 });
    const id = created.json.data.id;
    const complete = (readings) =>
      call("PATCH", `/api/maintenance/records/${id}`, {
        user: "chief",
        role: "admin",
        body: { status: "Completed", performedByName: "Bob", readings },
      });
    const lower = await complete({ mileage: 49000, engineHours: 4001 });
    assert.equal(lower.status, 400);
    assert.match(lower.json.message, /Mileage 49,000 \(opened at 50,000\)/);
    const done = await complete({ mileage: 50020, engineHours: 4002, pumpHours: 900 });
    assert.equal(done.status, 200);
    assert.deepEqual(done.json.data.openReadings, { mileage: 50000, engineHours: 4000, pumpHours: 900 });
    assert.deepEqual(done.json.data.completedReadings, { mileage: 50020, engineHours: 4002, pumpHours: 900 });
    const reopened = await call("PATCH", `/api/maintenance/records/${id}`, { user: "chief", role: "admin", body: { status: "In Progress" } });
    assert.equal(reopened.json.data.completedReadings, null);
  } finally {
    await close();
  }
});

test("Repair Made stays Draft until a cost, a part and an attachment are on the record", async () => {
  const { call, close } = await startServer();
  try {
    const part = await call("POST", "/api/maintenance/parts", {
      role: "admin",
      body: { partNumber: "CL-1", description: "Coolant", unitCost: 12, reorderLevel: 1 },
    });
    const partId = part.json.data.id;
    await call("POST", `/api/maintenance/parts/${partId}/stock`, { role: "admin", body: { kind: "received", quantity: 4 } });
    const attachment = { name: "receipt.txt", type: "text/plain", size: 4, dataUrl: "data:text/plain;base64,b2s=" };
    const base = {
      subjectRef: "E1",
      completedOn: "2026-12-17",
      completedByName: "Alice Adams",
      details: READINGS,
    };

    const drafted = await call("POST", "/api/inspections", {
      body: {
        ...base,
        results: {
          "engine-2": {
            result: "O",
            workOrder: { problem: "Coolant low", repair: "Topped off", performedBy: "Alice Adams", laborHours: 0.5, laborType: "On Shift" },
          },
        },
      },
    });
    assert.equal(drafted.status, 201);
    const draftId = drafted.json.data.results["engine-2"].recordId;
    const draft = (await call("GET", `/api/maintenance/records/${draftId}`)).json.data;
    assert.equal(draft.status, "Draft");
    const blocked = await call("PATCH", `/api/maintenance/records/${draftId}`, {
      user: "chief",
      role: "admin",
      body: { status: "Completed", performedByName: "Alice Adams", readings: READINGS.readings },
    });
    assert.equal(blocked.status, 400);
    assert.match(blocked.json.message, /cost, a part and an attachment/);

    const finished = await call("PATCH", `/api/maintenance/records/${draftId}`, {
      user: "chief",
      role: "admin",
      body: {
        status: "Completed",
        performedByName: "Alice Adams",
        readings: READINGS.readings,
        costs: [{ description: "Coolant", amount: 12, vendorId: "" }],
        parts: [{ partId, quantity: 1 }],
        attachments: [attachment],
      },
    });
    assert.equal(finished.status, 200);
    assert.equal(finished.json.data.status, "Completed");
    assert.equal(finished.json.data.costs.length, 1);
    assert.equal(finished.json.data.parts.length, 1);
    assert.equal(finished.json.data.attachments.length, 1);

    const completeOnSubmit = await call("POST", "/api/inspections", {
      body: {
        ...base,
        details: { ...READINGS, readings: { mileage: 50100, engineHours: 4005, pumpHours: 901 } },
        results: {
          "engine-2": {
            result: "O",
            workOrder: {
              problem: "Coolant low",
              repair: "Topped off",
              performedBy: "Alice Adams",
              laborHours: 0.5,
              costs: [{ description: "Coolant", amount: 12 }],
              parts: [{ partId, quantity: 1 }],
              attachments: [attachment],
            },
          },
        },
      },
    });
    assert.equal(completeOnSubmit.status, 201);
    const made = (await call("GET", `/api/maintenance/records/${completeOnSubmit.json.data.results["engine-2"].recordId}`)).json.data;
    assert.equal(made.status, "Completed");
    assert.equal(made.costs[0].description, "Coolant");
    assert.equal(made.parts[0].partId, partId);
    assert.equal(made.attachments[0].name, "receipt.txt");
    assert.deepEqual((await call("GET", `/api/maintenance/records/${made.id}`, { tenant: "tenantB" })).status, 404);
  } finally {
    await close();
  }
});

test("labor lines keep the person, date worked, hours, pay type and note", async () => {
  const { call, close } = await startServer();
  try {
    const record = await call("POST", "/api/maintenance/records", {
      body: { assets: [{ ref: "E1", label: "Engine 1" }], description: "Replace wiper motor" },
    });
    const id = record.json.data.id;
    const badDate = await call("PATCH", `/api/maintenance/records/${id}`, {
      body: { laborHours: [{ personName: "Alice", workDate: "12/17/2026", hours: 2, laborType: "Overtime" }] },
    });
    assert.equal(badDate.status, 400);
    assert.match(badDate.json.message, /Date Worked must be a date/);
    const logged = await call("PATCH", `/api/maintenance/records/${id}`, {
      body: {
        laborHours: [
          { personName: "Alice", workDate: "2026-12-17", hours: 2, laborType: "Overtime", note: "After shift" },
          { personName: "Bob", workDate: "2026-12-18", hours: 1.5, laborType: "Bogus" },
          { personName: "Nobody", hours: 0 },
        ],
      },
    });
    assert.equal(logged.status, 200);
    assert.deepEqual(logged.json.data.laborHours, [
      { personName: "Alice", workDate: "2026-12-17", hours: 2, laborType: "Overtime", note: "After shift" },
      { personName: "Bob", workDate: "2026-12-18", hours: 1.5, laborType: "On Shift", note: "" },
    ]);
    const someoneElse = await call("PATCH", `/api/maintenance/records/${id}`, { user: "bob", body: { laborHours: [] } });
    assert.equal(someoneElse.status, 403);
  } finally {
    await close();
  }
});

test("daily rig checks keep their own templates and numbers; level answers and kit counts file work orders on their own", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const rigTemplate = await call("GET", "/api/inspections/template?kind=rigCheck");
    assert.equal(rigTemplate.json.data.kind, "rigCheck");
    assert.equal(rigTemplate.json.data.name, "Default Daily Rig Check");
    assert.equal(rigTemplate.json.data.header.extras.kits, true);
    const inspectionTemplate = await call("GET", "/api/inspections/template");
    assert.equal(inspectionTemplate.json.data.kind, "inspection");
    assert.equal(inspectionTemplate.json.data.header.extras.equipment, true);
    assert.deepEqual(
      (await call("GET", "/api/inspections/templates?kind=rigCheck")).json.data.map((row) => row.name),
      ["Default Daily Rig Check"],
    );

    prisma.tables.kit.push(
      {
        id: "kitA",
        tenantId: "tenantA",
        name: "Jump Bag",
        locationRef: "E1",
        deletedAt: null,
        detailsJson: { contents: [{ id: "epi", label: "Epinephrine", par: 2, expires: true }, { id: "gauze", label: "Gauze", par: 10, expires: false }] },
      },
      { id: "kitB", tenantId: "tenantB", name: "Other Dept Bag", locationRef: "E1", deletedAt: null, detailsJson: { contents: [{ id: "x", label: "X", par: 1 }] } },
    );
    const kits = await call("GET", "/api/inspections/unit-kits?unit=E1");
    assert.deepEqual(kits.json.data.map((section) => section.title), ["Kit: Jump Bag"]);

    const body = {
      kind: "rigCheck",
      subjectRef: "E1",
      completedOn: "2026-12-24",
      completedByName: "Alice Adams",
      details: { officer: "Lt. Brown", station: "Station 1", readings: {} },
      results: {
        "rig-fuel": { value: "1/4" },
        "rig-def": { value: "Full" },
        "rig-tank": { value: "Half" },
        "kit-kitA-epi": { quantity: 1, expiration: "2026-12-01" },
        "kit-kitA-gauze": { quantity: 10 },
      },
    };
    const saved = await call("POST", "/api/inspections", { body });
    assert.equal(saved.status, 201, JSON.stringify(saved.json));
    assert.match(saved.json.data.submissionNumber, /^RIG-\d{2}-0001$/);
    assert.equal(saved.json.data.kind, "rigCheck");
    const results = saved.json.data.results;
    assert.equal(results["rig-fuel"].result, "X");
    assert.equal(results["rig-def"].result, "OK");
    assert.equal(results["rig-tank"], undefined);
    assert.equal(results["kit-kitA-epi"].result, "X");
    assert.deepEqual(results["kit-kitA-epi"].flags, ["Short 1 of 2", "Expired 2026-12-01"]);
    assert.equal(results["kit-kitA-gauze"].result, "OK");
    assert.equal(saved.json.data.repairCount, 2);
    const fuelRecord = prisma.tables.maintenanceRecord.find((row) => row.id === results["rig-fuel"].recordId);
    assert.match(fuelRecord.description, /Fuel level: 1\/4/);
    assert.ok(results["kit-kitA-epi"].recordId);

    const noExpiration = await call("POST", "/api/inspections", {
      body: { ...body, results: { "kit-kitA-epi": { quantity: 2 } } },
    });
    assert.equal(noExpiration.status, 400);
    assert.match(noExpiration.json.message, /expiration date for: Epinephrine/);

    assert.equal((await call("GET", "/api/inspections?kind=rigCheck")).json.data.length, 1);
    assert.equal((await call("GET", "/api/inspections")).json.data.length, 0);
    const report = await call("GET", `/api/inspections/${saved.json.data.id}`);
    assert.ok(report.json.data.sections.some((section) => section.title === "Kit: Jump Bag"));

    // Once the kit is sealed the rig check asks for the seal only, even when the browser still sends counts.
    prisma.tables.kit.find((row) => row.id === "kitA").detailsJson.seal = "tag";
    const sealedKits = await call("GET", "/api/inspections/unit-kits?unit=E1");
    assert.deepEqual(sealedKits.json.data[0].items.map((item) => [item.id, item.type]), [["kit-kitA-seal", "kitSeal"]]);
    const noSeal = await call("POST", "/api/inspections", { body });
    assert.equal(noSeal.status, 400);
    assert.match(noSeal.json.message, /seal/i);
    const sealOnly = await call("POST", "/api/inspections", {
      body: { ...body, results: { ...body.results, "kit-kitA-seal": { sealColor: "green", sealNumber: "200" } } },
    });
    assert.equal(sealOnly.status, 201, JSON.stringify(sealOnly.json));
    assert.equal(sealOnly.json.data.results["kit-kitA-seal"].result, "OK");
    assert.equal(sealOnly.json.data.results["kit-kitA-epi"], undefined, "a sealed kit is never counted on a rig check");

    const levelTemplate = await call("POST", "/api/inspections/templates", {
      role: "admin",
      body: {
        kind: "rigCheck",
        name: "Ambulance Rig Check",
        apparatus: ["M1"],
        header: {},
        sections: [
          {
            id: "s1",
            title: "Oxygen",
            items: [
              { id: "o2", label: "Main O2", type: "level", failOptions: ["Empty", "Nope"] },
              { id: "monitor", label: "Monitor", type: "select", options: ["Charged", "Charging", "Dead"], failOptions: ["Dead"] },
            ],
          },
        ],
      },
    });
    assert.equal(levelTemplate.status, 201, JSON.stringify(levelTemplate.json));
    assert.deepEqual(levelTemplate.json.data.sections[0].items[0].failOptions, ["Empty"]);
    assert.equal((await call("GET", "/api/inspections/template?kind=rigCheck&subjectRef=M1")).json.data.name, "Ambulance Rig Check");
    assert.equal((await call("GET", "/api/inspections/template?subjectRef=M1")).json.data.name, "Default Engine Inspection");
    const badChoice = await call("POST", "/api/inspections/templates", {
      role: "admin",
      body: { kind: "rigCheck", name: "Bad", sections: [{ id: "s1", title: "A", items: [{ id: "a", label: "Only one", type: "select", options: ["One"] }] }] },
    });
    assert.equal(badChoice.status, 400);
  } finally {
    await close();
  }
});
