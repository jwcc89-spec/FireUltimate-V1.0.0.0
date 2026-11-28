import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { normalizeAddress } from "./addressMatch.mjs";
import { register } from "./prevention.mjs";
import { register as registerImport } from "./preventionImport.mjs";
import { register as registerPrePlans } from "./preventionPrePlans.mjs";
import { cleanTime, register as registerInspections } from "./preventionInspections.mjs";

/** In-memory stand-in for the Prisma calls the prevention routes make. */
function createFakePrisma() {
  const tables = {
    property: [],
    propertyContact: [],
    prePlan: [],
    incident: [],
    inspection: [],
    checklistTemplate: [],
    checklistTemplateVersion: [],
    geofence: [],
    user: [],
    departmentDetails: [],
  };
  let nextId = 1;
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (expected === null) return row[key] == null;
      if (expected && typeof expected === "object" && Array.isArray(expected.in)) return expected.in.includes(row[key]);
      if (expected && typeof expected === "object" && "not" in expected) return row[key] !== expected.not;
      return row[key] === expected;
    });
  const pick = (row, select) =>
    !row || !select ? row : Object.fromEntries(Object.keys(select).map((key) => [key, row[key]]));
  const model = (name) => ({
    findMany: async ({ where, select } = {}) => tables[name].filter((row) => matches(row, where)).map((row) => pick(row, select)),
    findFirst: async ({ where, select } = {}) => pick(tables[name].find((row) => matches(row, where)) ?? null, select),
    findUnique: async ({ where, select } = {}) => pick(tables[name].find((row) => matches(row, where)) ?? null, select),
    create: async ({ data }) => {
      const now = new Date();
      const row = { id: `id${nextId++}`, deletedAt: null, createdAt: now, updatedAt: now, detailsJson: {}, ...data };
      tables[name].push(row);
      return row;
    },
    createMany: async ({ data }) => {
      const now = new Date();
      for (const entry of data) tables[name].push({ deletedAt: null, createdAt: now, updatedAt: now, detailsJson: {}, ...entry });
      return { count: data.length };
    },
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      for (const row of rows) Object.assign(row, data, { updatedAt: new Date() });
      return { count: rows.length };
    },
  });
  const prisma = { $transaction: async (writes) => Promise.all(writes) };
  for (const name of Object.keys(tables)) prisma[name] = model(name);
  return { prisma, tables };
}

async function startServer() {
  const { prisma, tables } = createFakePrisma();
  const app = express();
  app.use(express.json({ limit: "4mb" }));
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant"), name: "Kankakee Fire" };
    request.auth = { userId: "u1", username: "alice", role: "admin" };
    next();
  });
  registerImport(app, prisma);
  register(app, prisma);
  registerPrePlans(app, prisma);
  registerInspections(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { tenant = "tenantA", body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  return { call, tables, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("prevention permissions: members who view calls can read, managers change", () => {
  assert.equal(permissionForRequest("GET", "/api/prevention/properties"), "incidents.view");
  assert.equal(permissionForRequest("GET", "/api/prevention/properties/abc"), "incidents.view");
  assert.equal(permissionForRequest("POST", "/api/prevention/properties"), "prevention.manage");
  assert.equal(permissionForRequest("PATCH", "/api/prevention/properties/abc"), "prevention.manage");
  assert.equal(permissionForRequest("DELETE", "/api/prevention/properties/abc"), "prevention.manage");
  assert.equal(permissionForRequest("POST", "/api/prevention/properties/abc/contacts"), "prevention.manage");
  assert.equal(permissionForRequest("PATCH", "/api/prevention/contacts/abc"), "prevention.manage");
  assert.equal(permissionForRequest("DELETE", "/api/prevention/contacts/abc"), "prevention.manage");
  assert.equal(permissionForRequest("POST", "/api/prevention/properties/import"), "prevention.manage");
  assert.equal(permissionForRequest("GET", "/api/prevention/properties/abc/incidents"), "incidents.view");
  assert.equal(permissionForRequest("GET", "/api/prevention/preplans"), "incidents.view");
  assert.equal(permissionForRequest("POST", "/api/prevention/properties/abc/preplans"), "prevention.manage");
  assert.equal(permissionForRequest("PATCH", "/api/prevention/preplans/abc"), "prevention.manage");
  assert.equal(permissionForRequest("DELETE", "/api/prevention/preplans/abc"), "prevention.manage");
});

test("addresses are cleaned the same way however they were typed", () => {
  assert.equal(normalizeAddress("401 Maple Street"), "401 MAPLE ST");
  assert.equal(normalizeAddress("401 maple st., Apt 2B, Watseka IL"), "401 MAPLE ST");
  assert.equal(normalizeAddress("1995 South Schuyler Avenue #4"), "1995 S SCHUYLER AVE");
  assert.equal(normalizeAddress("55 Meadowview Ctr Suite 100"), "55 MEADOWVIEW CTR");
  assert.equal(normalizeAddress(""), "");
});

test("properties and contacts stay inside their own department", async () => {
  const { call, tables, close } = await startServer();
  try {
    const missing = await call("POST", "/api/prevention/properties", { body: { address: "  " } });
    assert.equal(missing.status, 400);

    const created = await call("POST", "/api/prevention/properties", {
      body: {
        name: "Meadowview Theatre",
        address: "55 Meadowview Center",
        city: "Kankakee",
        state: "IL",
        postalCode: "60901",
        propertyType: "commercial",
        occupancyType: "Assembly",
        squareFeet: "12,500",
        yearBuilt: 1987,
        latitude: 41.12,
        longitude: -87.86,
        streetViewPanoId: "pano123",
        streetViewHeading: 90,
        streetViewPitch: 5,
        notes: "Knox box at the north door",
      },
    });
    assert.equal(created.status, 201);
    const property = created.json.data;
    assert.equal(property.propertyType, "commercial");
    assert.equal(property.squareFeet, 12500);
    assert.equal(property.notes, "Knox box at the north door");
    assert.equal(tables.property[0].normalizedAddress, "55 MEADOWVIEW CTR");

    const halfPin = await call("PATCH", `/api/prevention/properties/${property.id}`, { body: { latitude: "" } });
    assert.equal(halfPin.status, 400);
    const badPhoto = await call("PATCH", `/api/prevention/properties/${property.id}`, { body: { photo: "data:text/html,<b>" } });
    assert.equal(badPhoto.status, 400);

    const owner = await call("POST", `/api/prevention/properties/${property.id}/contacts`, {
      body: { firstName: "Hailey", lastName: "Siegel", role: "Owner", isPrimary: true, phone: "815-555-0100" },
    });
    assert.equal(owner.status, 201);
    const manager = await call("POST", `/api/prevention/properties/${property.id}/contacts`, {
      body: { firstName: "Pen", lastName: "Harvick", role: "Manager", isPrimary: true },
    });
    assert.equal(manager.status, 201);
    const contacts = manager.json.data.contacts;
    assert.equal(contacts.filter((contact) => contact.isPrimary).length, 1);
    assert.equal(contacts[0].firstName, "Pen");
    assert.equal(manager.json.data.ownerName, "Hailey Siegel");

    const list = await call("GET", "/api/prevention/properties");
    assert.equal(list.json.data.length, 1);
    assert.equal(list.json.data[0].ownerName, "Hailey Siegel");
    assert.equal(list.json.data[0].contactCount, 2);
    assert.equal("photo" in list.json.data[0], false);

    const otherList = await call("GET", "/api/prevention/properties", { tenant: "tenantB" });
    assert.deepEqual(otherList.json.data, []);
    assert.equal((await call("GET", `/api/prevention/properties/${property.id}`, { tenant: "tenantB" })).status, 404);
    assert.equal(
      (await call("PATCH", `/api/prevention/properties/${property.id}`, { tenant: "tenantB", body: { name: "Nope" } })).status,
      404,
    );
    assert.equal((await call("DELETE", `/api/prevention/properties/${property.id}`, { tenant: "tenantB" })).status, 404);
    const contactId = contacts[0].id;
    assert.equal(
      (await call("POST", `/api/prevention/properties/${property.id}/contacts`, { tenant: "tenantB", body: { firstName: "X" } })).status,
      404,
    );
    assert.equal(
      (await call("PATCH", `/api/prevention/contacts/${contactId}`, { tenant: "tenantB", body: { firstName: "X" } })).status,
      404,
    );
    assert.equal((await call("DELETE", `/api/prevention/contacts/${contactId}`, { tenant: "tenantB" })).status, 404);

    const removedContact = await call("DELETE", `/api/prevention/contacts/${contactId}`);
    assert.equal(removedContact.json.data.contacts.length, 1);
    assert.equal((await call("DELETE", `/api/prevention/properties/${property.id}`)).status, 200);
    assert.deepEqual((await call("GET", "/api/prevention/properties")).json.data, []);
  } finally {
    await close();
  }
});

test("import previews rows, flags duplicates, and saves only into this department", async () => {
  const { call, tables, close } = await startServer();
  try {
    await call("POST", "/api/prevention/properties", { body: { address: "401 Maple Street", city: "Crescent City" } });
    const rows = [
      { address: "401 Maple St", city: "Crescent City", propertyType: "Residential" },
      { address: "12 Oak Ave", propertyType: "commercial", occupancyType: "business", ownerBusinessName: "Oak LLC" },
      { address: "12 Oak Avenue", propertyType: "Commercial" },
      { address: "", city: "Nowhere" },
      { address: "9 Elm St", propertyType: "Farm" },
      { address: "10 Elm St", latitude: "41.1" },
    ];
    const preview = await call("POST", "/api/prevention/properties/import", { body: { rows } });
    assert.equal(preview.status, 200);
    const result = preview.json.data.rows;
    assert.equal(preview.json.data.created, 0);
    assert.equal(result[0].duplicate, "existing");
    assert.equal(result[1].ok, true);
    assert.equal(result[2].duplicate, "file");
    assert.equal(result[3].ok, false);
    assert.match(result[4].error, /Residential or Commercial/);
    assert.equal(result[5].ok, false);
    assert.equal(tables.property.length, 1);

    const saved = await call("POST", "/api/prevention/properties/import", { body: { rows, commit: true } });
    assert.equal(saved.json.data.created, 1);
    assert.equal(tables.property.length, 2);
    const oak = tables.property.find((row) => row.address === "12 Oak Ave");
    assert.equal(oak.tenantId, "tenantA");
    assert.equal(oak.occupancyType, "Business");
    assert.equal(tables.propertyContact.length, 1);
    assert.equal(tables.propertyContact[0].role, "Owner");
    assert.equal(tables.propertyContact[0].propertyId, oak.id);

    const other = await call("POST", "/api/prevention/properties/import", {
      tenant: "tenantB",
      body: { rows: [{ address: "401 Maple St" }] },
    });
    assert.equal(other.json.data.rows[0].duplicate, "");
    assert.deepEqual((await call("GET", "/api/prevention/properties", { tenant: "tenantB" })).json.data, []);
  } finally {
    await close();
  }
});

test("call history matches cleaned addresses and pre-plans stay in their department", async () => {
  const { call, tables, close } = await startServer();
  try {
    const created = await call("POST", "/api/prevention/properties", { body: { address: "401 Maple Street" } });
    const id = created.json.data.id;
    const day = (n) => new Date(Date.UTC(2026, 10, n));
    tables.incident.push(
      { id: "i1", tenantId: "tenantA", address: "401 MAPLE ST, Crescent City", incidentType: "Fire Alarm", deletedAt: null, createdAt: day(1) },
      { id: "i2", tenantId: "tenantA", address: "401 maple st apt 3 crescent city", incidentType: "EMS", deletedAt: null, createdAt: day(5) },
      { id: "i3", tenantId: "tenantA", address: "4011 Maple St", incidentType: "EMS", deletedAt: null, createdAt: day(6) },
      { id: "i4", tenantId: "tenantB", address: "401 Maple St", incidentType: "EMS", deletedAt: null, createdAt: day(7) },
      { id: "i5", tenantId: "tenantA", address: "401 Maple St", incidentType: "EMS", deletedAt: day(8), createdAt: day(8) },
    );
    const history = await call("GET", `/api/prevention/properties/${id}/incidents`);
    assert.deepEqual(history.json.data.incidents.map((row) => row.id), ["i2", "i1"]);
    assert.equal(history.json.data.countsByType.length, 2);
    assert.equal((await call("GET", `/api/prevention/properties/${id}/incidents`, { tenant: "tenantB" })).status, 404);

    const plan = await call("POST", `/api/prevention/properties/${id}/preplans`, {
      body: { template: "complex", title: "Main building", reviewedOn: "2026-11-20", answers: { knoxBox: "North door", "bad key!": "x", empty: "  " } },
    });
    assert.equal(plan.status, 201);
    assert.equal(plan.json.data.template, "complex");
    assert.deepEqual(plan.json.data.answers, { knoxBox: "North door" });
    const planId = plan.json.data.id;

    const detail = await call("GET", `/api/prevention/properties/${id}`);
    assert.equal(detail.json.data.prePlans.length, 1);
    assert.equal(detail.json.data.prePlans[0].reviewedOn, "2026-11-20");

    const list = await call("GET", "/api/prevention/preplans");
    assert.equal(list.json.data[0].propertyAddress, "401 Maple Street");
    assert.equal("answers" in list.json.data[0], false);

    assert.deepEqual((await call("GET", "/api/prevention/preplans", { tenant: "tenantB" })).json.data, []);
    assert.equal((await call("GET", `/api/prevention/preplans/${planId}`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("PATCH", `/api/prevention/preplans/${planId}`, { tenant: "tenantB", body: { title: "x" } })).status, 404);
    assert.equal((await call("DELETE", `/api/prevention/preplans/${planId}`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("POST", `/api/prevention/properties/${id}/preplans`, { tenant: "tenantB", body: {} })).status, 404);

    const edited = await call("PATCH", `/api/prevention/preplans/${planId}`, { body: { answers: { gasShutoff: "Basement" } } });
    assert.deepEqual(edited.json.data.answers, { gasShutoff: "Basement" });
    assert.equal(edited.json.data.title, "Main building");
    assert.equal((await call("PATCH", `/api/prevention/preplans/${planId}`, { body: { reviewedOn: "soon" } })).status, 400);
    assert.equal((await call("DELETE", `/api/prevention/preplans/${planId}`)).status, 200);
    assert.deepEqual((await call("GET", "/api/prevention/preplans")).json.data, []);
  } finally {
    await close();
  }
});

test("import fills blank fields on existing properties and adds an owner only when there is none", async () => {
  const { call, tables, close } = await startServer();
  try {
    const created = await call("POST", "/api/prevention/properties", { body: { address: "12 Oak Ave", city: "Kankakee", yearBuilt: "1990" } });
    const id = created.json.data.id;
    const rows = [{ address: "12 Oak Avenue", city: "Watseka", state: "IL", yearBuilt: "2001", squareFeet: "1,500", ownerFirstName: "Pat" }];
    const preview = await call("POST", "/api/prevention/properties/import", { body: { rows } });
    assert.equal(preview.json.data.mode, "fill");
    assert.deepEqual(preview.json.data.rows[0].fills, ["State", "Square Feet", "Owner contact"]);
    assert.equal(tables.property[0].state, "");

    const saved = await call("POST", "/api/prevention/properties/import", { body: { rows, commit: true } });
    assert.equal(saved.json.data.created, 0);
    assert.equal(saved.json.data.updated, 1);
    const row = tables.property.find((entry) => entry.id === id);
    assert.equal(row.city, "Kankakee");
    assert.equal(row.yearBuilt, 1990);
    assert.equal(row.state, "IL");
    assert.equal(row.squareFeet, 1500);
    assert.equal(tables.propertyContact.length, 1);
    assert.equal(tables.propertyContact[0].isPrimary, true);

    const again = await call("POST", "/api/prevention/properties/import", { body: { rows, commit: true } });
    assert.equal(again.json.data.updated, 0);
    assert.equal(tables.propertyContact.length, 1);

    const skipped = await call("POST", "/api/prevention/properties/import", { body: { rows: [{ address: "12 Oak Ave", notes: "x" }], existing: "skip", commit: true } });
    assert.equal(skipped.json.data.updated, 0);

    const other = await call("POST", "/api/prevention/properties/import", { tenant: "tenantB", body: { rows, commit: true } });
    assert.equal(other.json.data.created, 1);
    assert.equal(row.state, "IL");
  } finally {
    await close();
  }
});

test("NERIS property match finds properties at the call address with their contacts", async () => {
  const { call, close } = await startServer();
  try {
    const created = await call("POST", "/api/prevention/properties", { body: { address: "385 E Oak Street", city: "Kankakee" } });
    await call("POST", `/api/prevention/properties/${created.json.data.id}/contacts`, {
      body: { firstName: "Dana", lastName: "Lee", role: "Manager", phone: "815-555-0101" },
    });
    const found = await call("GET", `/api/prevention/properties/match?address=${encodeURIComponent("385 E OAK ST, KANKAKEE IL")}`);
    assert.equal(found.json.data.length, 1);
    assert.equal(found.json.data[0].contacts[0].role, "Manager");
    const none = await call("GET", `/api/prevention/properties/match?address=${encodeURIComponent("3851 E Oak St")}`);
    assert.equal(none.json.data.length, 0);
    const other = await call("GET", `/api/prevention/properties/match?address=${encodeURIComponent("385 E Oak St")}`, { tenant: "tenantB" });
    assert.equal(other.json.data.length, 0);
  } finally {
    await close();
  }
});

test("inspection permissions: anyone completes, managers schedule and build templates", () => {
  assert.equal(permissionForRequest("GET", "/api/prevention/inspections"), "incidents.view");
  assert.equal(permissionForRequest("POST", "/api/prevention/inspections/abc/start"), "incidents.view");
  assert.equal(permissionForRequest("POST", "/api/prevention/inspections/abc/complete"), "incidents.view");
  assert.equal(permissionForRequest("POST", "/api/prevention/inspections"), "prevention.manage");
  assert.equal(permissionForRequest("PATCH", "/api/prevention/inspections/abc"), "prevention.manage");
  assert.equal(permissionForRequest("DELETE", "/api/prevention/inspections/abc"), "prevention.manage");
  assert.equal(permissionForRequest("POST", "/api/prevention/inspection-templates"), "prevention.manage");
  assert.equal(permissionForRequest("PATCH", "/api/prevention/inspection-templates/abc"), "prevention.manage");
  assert.equal(cleanTime("930"), "09:30");
  assert.equal(cleanTime("14:05"), "14:05");
  assert.equal(cleanTime(""), "");
  assert.throws(() => cleanTime("25:00"));
});

test("inspections: schedule, complete with a failed item, reinspect, and stay in their department", async () => {
  const { call, tables, close } = await startServer();
  try {
    tables.user.push({ id: "u1", tenantId: "tenantA", username: "alice" }, { id: "u2", tenantId: "tenantB", username: "bob" });
    tables.departmentDetails.push({
      tenantId: "tenantA",
      payloadJson: {
        userFullNames: { alice: "Alice Smith" },
        stationRecords: [{ name: "Station 2" }, { name: "Station 1" }],
        shiftInformationEntries: [{ shiftType: "A Shift" }],
        apparatusRecords: [{ unitId: "E1" }],
      },
    });
    tables.geofence.push({
      id: "g1",
      tenantId: "tenantA",
      name: "District 3",
      kind: "district",
      deletedAt: null,
      geometryJson: { type: "Polygon", coordinates: [[[-88, 41], [-87, 41], [-87, 42], [-88, 42], [-88, 41]]] },
    });

    const options = await call("GET", "/api/prevention/inspection-options");
    assert.equal(options.json.data.me, "Alice Smith");
    assert.deepEqual(options.json.data.stations, ["Station 1", "Station 2"]);
    assert.deepEqual(options.json.data.districts, ["District 3"]);
    assert.deepEqual((await call("GET", "/api/prevention/inspection-options", { tenant: "tenantB" })).json.data.stations, []);

    const templates = await call("GET", "/api/prevention/inspection-templates");
    assert.equal(templates.json.data.length, 1);
    const template = templates.json.data[0];
    assert.equal(template.name, "General Fire Inspection");
    await call("GET", "/api/prevention/inspection-templates");
    assert.equal(tables.checklistTemplate.filter((row) => row.tenantId === "tenantA").length, 1);

    const property = await call("POST", "/api/prevention/properties", {
      body: { address: "385 E Oak St", latitude: 41.5, longitude: -87.5 },
    });
    const propertyId = property.json.data.id;

    assert.equal((await call("POST", "/api/prevention/inspections", { body: { propertyId, inspectionType: "Annual" }, tenant: "tenantB" })).status, 400);
    assert.equal((await call("POST", "/api/prevention/inspections", { body: { propertyId } })).status, 400);
    const scheduled = await call("POST", "/api/prevention/inspections", {
      body: {
        propertyId,
        inspectionType: "Annual",
        scheduledOn: "2026-12-01",
        scheduledTime: "930",
        leadInspector: "Alice Smith",
        otherInspectors: ["Bob", "Bob", ""],
        templateId: template.id,
      },
    });
    assert.equal(scheduled.status, 201);
    const first = scheduled.json.data;
    assert.match(first.inspectionNumber, /^FPI-\d{2}-0001$/);
    assert.equal(first.scheduledTime, "09:30");
    assert.equal(first.district, "District 3");
    assert.deepEqual(first.otherInspectors, ["Bob"]);
    assert.equal(first.templateName, "General Fire Inspection");

    const second = await call("POST", "/api/prevention/inspections", { body: { propertyId, inspectionType: "Complaint" } });
    assert.match(second.json.data.inspectionNumber, /-0002$/);

    assert.deepEqual((await call("GET", "/api/prevention/inspections", { tenant: "tenantB" })).json.data, []);
    assert.equal((await call("GET", `/api/prevention/inspections/${first.id}`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("POST", `/api/prevention/inspections/${first.id}/start`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("POST", `/api/prevention/inspections/${first.id}/complete`, { tenant: "tenantB", body: { outcome: "Passed" } })).status, 404);
    assert.equal((await call("DELETE", `/api/prevention/inspections/${first.id}`, { tenant: "tenantB" })).status, 404);

    assert.equal((await call("POST", `/api/prevention/inspections/${first.id}/start`)).status, 200);
    const detail = await call("GET", `/api/prevention/inspections/${first.id}`);
    assert.equal(detail.json.data.status, "In Progress");
    const items = detail.json.data.sections.flatMap((section) => section.items);
    assert.ok(items.length > 5);

    const partial = await call("POST", `/api/prevention/inspections/${first.id}/complete`, { body: { outcome: "Passed", results: {} } });
    assert.equal(partial.status, 400);

    const results = Object.fromEntries(items.map((item, index) => [item.id, { value: index === 0 ? "Fail" : "OK", note: index === 0 ? "Bulb out" : "" }]));
    const done = await call("POST", `/api/prevention/inspections/${first.id}/complete`, {
      body: { outcome: "Failed", results, completedOn: "2026-12-01", reinspectOn: "2026-12-15", reinspectTime: "1000" },
    });
    assert.equal(done.status, 200);
    assert.equal(done.json.data.status, "Pending Reinspection");
    assert.equal(done.json.data.flagCount, 1);
    assert.equal(done.json.data.completedBy, "Alice Smith");
    const reinspection = tables.inspection.find((row) => row.id === done.json.data.reinspectionId);
    assert.equal(reinspection.isReinspection, true);
    assert.equal(reinspection.scheduledTime, "10:00");

    const again = await call("POST", `/api/prevention/inspections/${first.id}/complete`, { body: { outcome: "Passed", results } });
    assert.equal(again.status, 400);

    const passed = await call("POST", `/api/prevention/inspections/${reinspection.id}/complete`, {
      body: { outcome: "Passed", results: Object.fromEntries(items.map((item) => [item.id, { value: "OK" }])) },
    });
    assert.equal(passed.json.data.status, "Passed");
    assert.equal(tables.inspection.find((row) => row.id === first.id).status, "Failed");

    const edited = await call("PATCH", `/api/prevention/inspections/${second.json.data.id}`, { body: { status: "Cancelled", scheduledTime: "1600" } });
    assert.equal(edited.json.data.status, "Cancelled");
    assert.equal(edited.json.data.scheduledTime, "16:00");
    assert.equal((await call("PATCH", `/api/prevention/inspections/${second.json.data.id}`, { tenant: "tenantB", body: { status: "Passed" } })).status, 404);

    const forProperty = await call("GET", `/api/prevention/inspections?propertyId=${propertyId}`);
    assert.equal(forProperty.json.data.length, 3);
    assert.equal((await call("DELETE", `/api/prevention/inspections/${second.json.data.id}`)).status, 200);
    assert.equal((await call("GET", `/api/prevention/inspections?propertyId=${propertyId}`)).json.data.length, 2);

    const custom = await call("POST", "/api/prevention/inspection-templates", {
      body: { name: "Hood Check", sections: [{ id: "hood", title: "Hood", items: [{ id: "hood-1", label: "Tag current", type: "check" }] }] },
    });
    assert.equal(custom.status, 201);
    assert.equal((await call("PATCH", `/api/prevention/inspection-templates/${custom.json.data.id}`, { tenant: "tenantB", body: { name: "x", sections: [] } })).status, 404);
    const bumped = await call("PATCH", `/api/prevention/inspection-templates/${custom.json.data.id}`, {
      body: { name: "Hood Check", sections: [{ id: "hood", title: "Hood", items: [{ id: "hood-1", label: "Tag current", type: "check" }, { id: "hood-2", label: "Filters clean", type: "check" }] }] },
    });
    assert.equal(bumped.json.data.version, 2);
    assert.equal((await call("GET", "/api/prevention/inspection-templates", { tenant: "tenantB" })).json.data.some((row) => row.name === "Hood Check"), false);
  } finally {
    await close();
  }
});
