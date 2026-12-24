import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { cadTimeToLocal, cleanPayload, lockedChangeEntry, payloadFromIncident, register } from "./ems.mjs";
import { sceneFieldsFromAddress, sceneFieldsWithLookup, splitIncidentAddress } from "./emsAddress.mjs";
import { DEFAULT_EMS_LIST_ITEMS } from "./emsDefaults.mjs";
import { withOffset } from "./emsNemsisXml.mjs";
import { namesOnUnit, parseAt, shiftDaysCovering } from "./emsScheduleCrew.mjs";

/** In-memory stand-in for the Prisma calls the EMS routes make. */
function createFakePrisma() {
  const tables = {
    emsReport: [],
    emsReportChange: [],
    emsAccessLog: [],
    emsListItem: [],
    emsAgencySettings: [],
    incident: [],
    comment: [],
    emsQmReviewType: [],
    emsQmReview: [],
    customFieldDefinition: [],
    customFieldPlacement: [],
    customFieldValue: [],
  };
  let nextId = 1;
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (expected === null) return row[key] == null;
      return row[key] === expected;
    });
  const stamp = (data) => ({ id: `id${nextId++}`, deletedAt: null, createdAt: new Date(), updatedAt: new Date(), ...data });
  const model = (name) => ({
    findMany: async ({ where, take } = {}) => {
      const rows = tables[name].filter((row) => matches(row, where));
      return take ? rows.slice(0, take) : rows;
    },
    findFirst: async ({ where } = {}) => tables[name].find((row) => matches(row, where)) ?? null,
    findUnique: async ({ where }) => tables[name].find((row) => matches(row, where)) ?? null,
    create: async ({ data }) => {
      if (name === "emsReport" && tables.emsReport.some((row) => row.tenantId === data.tenantId && row.reportNumber === data.reportNumber)) {
        throw Object.assign(new Error("unique"), { code: "P2002" });
      }
      const row = stamp(data);
      tables[name].push(row);
      return row;
    },
    createMany: async ({ data }) => {
      for (const entry of data) tables[name].push(stamp(entry));
      return { count: data.length };
    },
    update: async ({ where, data }) => {
      const row = tables[name].find((entry) => entry.id === where.id);
      // Real updatedAt always moves forward; make sure two quick saves never share a timestamp.
      return Object.assign(row, data, { updatedAt: new Date(row.updatedAt.getTime() + 1000) });
    },
    updateMany: async ({ where, data }) => {
      let count = 0;
      for (const row of tables[name]) {
        if (!matches(row, where)) continue;
        Object.assign(row, data);
        count += 1;
      }
      return { count };
    },
    upsert: async ({ where, create, update }) => {
      const row = tables[name].find((entry) => matches(entry, where));
      if (row) return Object.assign(row, update);
      const created = stamp(create);
      tables[name].push(created);
      return created;
    },
  });
  const prisma = {
    tables,
    departmentDetails: { findUnique: async () => ({ payloadJson: { userFullNames: { alice: "Alice Medic" } } }) },
    rolePermission: { findUnique: async () => null },
    personnelDetails: { findMany: async () => [] },
  };
  for (const name of Object.keys(tables)) prisma[name] = model(name);
  // Person grants only (tests push { tenantId, userId, permission, effect }).
  prisma.accessGrants = [];
  prisma.accessGrant = {
    findMany: async ({ where }) =>
      prisma.accessGrants.filter((grant) => grant.tenantId === where.tenantId && where.OR.some((filter) => filter.userId === grant.userId)),
  };
  return prisma;
}

async function startServer({ realValidate = false } = {}) {
  const prisma = createFakePrisma();
  const app = express();
  app.use(express.json({ limit: "4mb" }));
  app.use((request, _response, next) => {
    const user = request.get("x-user") || "alice";
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: user, username: user, role: request.get("x-role") || "user" };
    next();
  });
  // The Census lookup is faked so tests never call the network.
  const addressLookup = async (query) => (query.includes("Court") ? { zip: "60901", county: "17091" } : {});
  // The NEMSIS check is faked too; a test pushes issues here to make it fail.
  const checkIssues = [];
  const validate = async () => ({ issues: checkIssues, skipped: [] });
  register(app, prisma, realValidate ? { addressLookup } : { addressLookup, validate });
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
    if ((response.headers.get("content-type") ?? "").includes("xml")) {
      return { status: response.status, text: await response.text(), headers: response.headers };
    }
    return { status: response.status, json: await response.json() };
  };
  return { prisma, call, checkIssues, close: () => new Promise((resolve) => server.close(resolve)) };
}

const YEAR = String(new Date().getUTCFullYear()).slice(-2);

test("EMS permissions: patient reports need ems.write even to read; delete needs ems.review; settings and lists need ems.manage", () => {
  assert.equal(permissionForRequest("GET", "/api/ems/reports"), "ems.write");
  assert.equal(permissionForRequest("GET", "/api/ems/reports/abc"), "ems.write");
  assert.equal(permissionForRequest("GET", "/api/ems/reports/abc/history"), "ems.write");
  assert.equal(permissionForRequest("POST", "/api/ems/reports"), "ems.write");
  assert.equal(permissionForRequest("PATCH", "/api/ems/reports/abc"), "ems.write");
  assert.equal(permissionForRequest("DELETE", "/api/ems/reports/abc"), "ems.review");
  assert.equal(permissionForRequest("GET", "/api/ems/settings"), "ems.write");
  assert.equal(permissionForRequest("PUT", "/api/ems/settings"), "ems.manage");
  assert.equal(permissionForRequest("GET", "/api/ems/lists"), "ems.write");
  assert.equal(permissionForRequest("POST", "/api/ems/lists"), "ems.manage");
});

test("reports are numbered per department per year and stay inside their department", async () => {
  const { call, close } = await startServer();
  try {
    const first = await call("POST", "/api/ems/reports", { body: {} });
    assert.equal(first.status, 201);
    assert.equal(first.json.data.reportNumber, `${YEAR}-0001`);
    assert.equal(first.json.data.status, "Draft");
    assert.equal(first.json.data.createdBy, "Alice Medic");
    assert.equal(first.json.data.payload["eRecord.01"], `${YEAR}-0001`);
    assert.equal((await call("POST", "/api/ems/reports", { body: {} })).json.data.reportNumber, `${YEAR}-0002`);
    assert.equal((await call("POST", "/api/ems/reports", { tenant: "tenantB", body: {} })).json.data.reportNumber, `${YEAR}-0001`);

    const id = first.json.data.id;
    assert.equal((await call("GET", `/api/ems/reports/${id}`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("PATCH", `/api/ems/reports/${id}`, { tenant: "tenantB", body: { payload: {} } })).status, 404);
    assert.equal((await call("DELETE", `/api/ems/reports/${id}`, { tenant: "tenantB", role: "admin" })).status, 404);
    assert.equal((await call("GET", `/api/ems/reports/${id}/history`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("GET", "/api/ems/reports")).json.data.length, 2);
    assert.equal((await call("GET", "/api/ems/reports", { tenant: "tenantB" })).json.data.length, 1);
  } finally {
    await close();
  }
});

test("opening, exporting and finding a chart is logged; only reviewers in the same department see the log", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const created = await call("POST", "/api/ems/reports", {
      body: { payload: { "ePatient.02": "Accesstest", "ePatient.17": "1970-01-02" }, summary: { patientLastName: "Accesstest" } },
    });
    const id = created.json.data.id;
    assert.equal(prisma.tables.emsAccessLog.length, 0);

    await call("GET", `/api/ems/reports/${id}`);
    assert.equal((await call("GET", `/api/ems/reports/${id}/nemsis.xml`, { user: "bob" })).status, 403);
    await call("GET", `/api/ems/reports/${id}/nemsis.xml`, { user: "bob", role: "admin" });
    await call("POST", "/api/ems/patients/search", { body: { lastName: "accesstest", dob: "1970-01-02" } });
    await call("GET", `/api/ems/reports/${id}`, { tenant: "tenantB" });
    assert.deepEqual(
      prisma.tables.emsAccessLog.map((row) => [row.tenantId, row.reportId, row.action, row.actorUsername]),
      [
        ["tenantA", id, "view", "alice"],
        ["tenantA", id, "export", "bob"],
        ["tenantA", id, "patient search", "alice"],
      ],
    );

    assert.equal((await call("GET", `/api/ems/reports/${id}/access`)).status, 403);
    assert.equal((await call("GET", `/api/ems/reports/${id}/access`, { tenant: "tenantB", role: "admin" })).status, 404);
    const log = await call("GET", `/api/ems/reports/${id}/access`, { role: "admin" });
    assert.equal(log.status, 200);
    assert.deepEqual(log.json.data.map((entry) => entry.action).sort(), ["export", "patient search", "view"]);
    assert.equal(prisma.tables.emsAccessLog.length, 3);

    prisma.emsAccessLog.create = async () => {
      throw new Error("database down");
    };
    const originalError = console.error;
    console.error = () => {};
    try {
      assert.equal((await call("GET", `/api/ems/reports/${id}`)).status, 200);
    } finally {
      console.error = originalError;
    }
  } finally {
    await close();
  }
});

test("a report started from an incident copies the call details, and another department's incident is refused", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.tables.incident.push(
      {
        id: "inc1",
        tenantId: "tenantA",
        deletedAt: null,
        incidentNumber: "26-0412",
        dispatchNumber: "26018614",
        address: "540 E Court St, Kankakee",
        incidentType: "Medical - Chest Pain",
        assignedUnits: "M1, E2",
        receivedAt: "2026-11-28 13:35:00",
      },
      { id: "incB", tenantId: "tenantB", deletedAt: null, incidentNumber: "X", address: "Elsewhere", receivedAt: "" },
    );
    const created = await call("POST", "/api/ems/reports", { body: { incidentId: "inc1" } });
    assert.equal(created.status, 201);
    const data = created.json.data;
    assert.equal(data.incidentId, "inc1");
    assert.equal(data.incidentNumber, "26-0412");
    assert.equal(data.dispatchNumber, "26018614");
    assert.equal(data.payload["eScene.15"], "540 E Court St");
    assert.equal(data.payload["eScene.17"], "Kankakee");
    assert.equal(data.payload["eScene.18"], "17");
    assert.equal(data.payload["eScene.19"], "60901");
    assert.equal(data.payload["eScene.21"], "17091");
    assert.equal(data.address, "540 E Court St");
    assert.equal(data.payload["eTimes.01"], "2026-11-28T13:35:00");
    assert.equal(data.payload["eResponse.05"], "2205001");
    assert.equal(data.payload["custom.cadCallType"], "Medical - Chest Pain");
    assert.equal(data.serviceDate, "2026-11-28");

    assert.equal((await call("POST", "/api/ems/reports", { body: { incidentId: "incB" } })).status, 400);
    assert.equal((await call("GET", "/api/ems/reports?incidentId=inc1")).json.data.length, 1);
  } finally {
    await close();
  }
});

test("saving keeps list columns in step, logs only field names, refuses unknown fields, stale saves and locked reports", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const created = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    assert.equal(created.payload["ePatient.16"], "2516009");
    const payload = {
      ...created.payload,
      "eResponse.13": "M1",
      "ePatient.02": "Testpatient",
      "ePatient.03": "Jane",
      "eTimes.03": "2026-11-27T22:10:00",
      "eCrew.CrewGroup": [
        { id: "c1", "eCrew.01": "Bob Driver", "eCrew.02": "9925005", "eCrew.03": ["2403001"] },
        { id: "c2", "eCrew.01": "Alice Medic", "eCrew.02": "9925007", "eCrew.03": ["2403011"] },
      ],
    };
    const saved = await call("PATCH", `/api/ems/reports/${created.id}`, {
      body: { payload, summary: { dispositionLabel: "Patient Contact Made" }, expectedUpdatedAt: created.updatedAt },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.data.unit, "M1");
    assert.equal(saved.json.data.patientLastName, "Testpatient");
    assert.equal(saved.json.data.serviceDate, "2026-11-27");
    assert.equal(saved.json.data.primaryProviderName, "Alice Medic");
    assert.equal(saved.json.data.dispositionLabel, "Patient Contact Made");

    const changes = prisma.tables.emsReportChange.filter((row) => row.reportId === created.id);
    const last = changes[changes.length - 1];
    assert.deepEqual(last.fieldNames, ["eCrew.CrewGroup", "ePatient.02", "ePatient.03", "eResponse.13", "eTimes.03"]);
    assert.ok(!JSON.stringify(last).includes("Testpatient"), "the change log must not hold patient values");

    const stale = await call("PATCH", `/api/ems/reports/${created.id}`, {
      body: { payload: { ...payload, "ePatient.03": "Janet" }, expectedUpdatedAt: created.updatedAt },
    });
    assert.equal(stale.status, 409);

    const unknown = await call("PATCH", `/api/ems/reports/${created.id}`, { body: { payload: { patientName: "x" } } });
    assert.equal(unknown.status, 400);

    prisma.tables.emsReport.find((row) => row.id === created.id).status = "Locked";
    assert.equal((await call("PATCH", `/api/ems/reports/${created.id}`, { body: { payload } })).status, 400);

    const history = await call("GET", `/api/ems/reports/${created.id}/history`);
    assert.equal(history.json.data.length, 2);
  } finally {
    await close();
  }
});

test("patient lookup needs last name and date of birth, copies demographics only, and stays inside the department", async () => {
  const { call, close } = await startServer();
  try {
    const demographics = {
      "ePatient.02": "Testcase",
      "ePatient.03": "Pat",
      "ePatient.17": "1960-04-02",
      "ePatient.05": "100 Demo St",
      "eHistory.06": ["Z88.0"],
      "eExam.01": "80",
      "eNarrative.01": "Not copied.",
    };
    const prior = (await call("POST", "/api/ems/reports", { body: { payload: demographics } })).json.data;
    const current = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    await call("POST", "/api/ems/reports", { tenant: "tenantB", body: { payload: demographics } });

    assert.equal((await call("POST", "/api/ems/patients/search", { body: { lastName: "Testcase" } })).status, 400);
    const found = await call("POST", "/api/ems/patients/search", { body: { lastName: "testcase", firstName: "pa", dob: "1960-04-02", exclude: current.id } });
    assert.equal(found.status, 200);
    assert.equal(found.json.data.length, 1);
    assert.equal(found.json.data[0].reportId, prior.id);
    assert.equal(found.json.data[0].demographics["ePatient.05"], "100 Demo St");
    assert.deepEqual(found.json.data[0].demographics["eHistory.06"], ["Z88.0"]);
    assert.equal(found.json.data[0].demographics["eNarrative.01"], undefined);
    assert.equal((await call("POST", "/api/ems/patients/search", { body: { lastName: "Testcase", dob: "1960-04-03" } })).json.data.length, 0);
    assert.equal((await call("POST", "/api/ems/patients/search", { body: { lastName: "Testcase", dob: "1960-04-02", exclude: prior.id } })).json.data.length, 0);
    assert.equal((await call("POST", "/api/ems/patients/search", { body: { lastName: "Testcase", dob: "1960-04-02" }, tenant: "tenantB" })).json.data.length, 1);
    assert.equal((await call("POST", "/api/ems/patients/search", { body: { lastName: "Testcase", dob: "1960-04-02" }, tenant: "tenantC" })).json.data.length, 0);
  } finally {
    await close();
  }
});

test("report numbers follow the department's digit setting, and only a reviewer can change one", async () => {
  const { prisma, call, close } = await startServer();
  try {
    assert.equal((await call("PUT", "/api/ems/settings", { role: "admin", body: { reportNumberDigits: 7 } })).json.data.reportNumberDigits, 7);
    const agencies = (
      await call("PUT", "/api/ems/settings", {
        role: "admin",
        body: { reportNumberDigits: 7, otherAgencies: [{ name: " Kankakee PD ", agencyId: "IL-0001", serviceType: "2704009", junk: 1 }, { name: "", agencyId: "x" }] },
      })
    ).json.data.otherAgencies;
    assert.deepEqual(agencies, [{ name: "Kankakee PD", agencyId: "IL-0001", serviceType: "2704009" }]);
    const kfd = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    assert.equal(kfd.reportNumber, `${YEAR}-0000001`);
    await call("PUT", "/api/ems/settings", { tenant: "tenantB", role: "admin", body: { reportNumberDigits: 3 } });
    assert.equal((await call("POST", "/api/ems/reports", { tenant: "tenantB", body: {} })).json.data.reportNumber, `${YEAR}-001`);
    assert.equal((await call("PUT", "/api/ems/settings", { role: "admin", body: { reportNumberDigits: 12 } })).json.data.reportNumberDigits, 4);
    assert.equal((await call("PUT", "/api/ems/settings", { role: "admin", body: { reportNumberDigits: 10 } })).json.data.reportNumberDigits, 10);
    await call("PUT", "/api/ems/settings", { role: "admin", body: { reportNumberDigits: 4 } });

    assert.equal((await call("PATCH", `/api/ems/reports/${kfd.id}`, { body: { reportNumber: `${YEAR}-0000050` } })).status, 403);
    const renamed = await call("PATCH", `/api/ems/reports/${kfd.id}`, { role: "admin", body: { reportNumber: `${YEAR}-0000050` } });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.json.data.reportNumber, `${YEAR}-0000050`);
    assert.equal(renamed.json.data.payload["eRecord.01"], `${YEAR}-0000050`);
    assert.deepEqual(prisma.tables.emsReportChange.at(-1).fieldNames, ["report number"]);
    const other = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    assert.equal(other.reportNumber, `${YEAR}-0051`);
    assert.equal((await call("PATCH", `/api/ems/reports/${other.id}`, { role: "admin", body: { reportNumber: `${YEAR}-0000050` } })).status, 400);
    assert.equal((await call("PATCH", `/api/ems/reports/${other.id}`, { role: "admin", body: { reportNumber: "26 / 1" } })).status, 400);
  } finally {
    await close();
  }
});

test("submit, return, lock and unlock follow the review rules; comments stay with the report", async () => {
  const { call, checkIssues, close } = await startServer();
  try {
    const report = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    const path = `/api/ems/reports/${report.id}`;
    assert.equal((await call("POST", `${path}/status`, { body: { action: "unlock" }, role: "admin" })).status, 400);
    const submitted = await call("POST", `${path}/status`, { body: { action: "submit" } });
    assert.equal(submitted.json.data.status, "In Review");
    const returned = await call("POST", `${path}/status`, { role: "admin", body: { action: "return", note: "Add the narrative." } });
    assert.equal(returned.json.data.status, "Draft");
    await call("POST", `${path}/status`, { body: { action: "submit" } });
    // Lock requires the actor to be on the crew (or a reviewer / billing). Put Alice on the crew first.
    await call("PATCH", path, {
      body: { payload: { "eCrew.CrewGroup": [{ id: "c1", "eCrew.01": "Alice Medic", "eCrew.02": "9925007", "eCrew.03": [] }] } },
    });

    checkIssues.push({ level: "error", source: "national", element: "eTimes.03", message: "Missing", location: "" });
    const refused = await call("POST", `${path}/status`, { body: { action: "lock" } });
    assert.equal(refused.status, 400);
    assert.match(refused.json.message, /NEMSIS check found 1 error/);
    assert.equal(refused.json.data.counts.error, 1);
    assert.equal(refused.json.data.issues[0].element, "eTimes.03");
    checkIssues.length = 0;

    const locked = await call("POST", `${path}/status`, { body: { action: "lock" } });
    assert.equal(locked.json.data.status, "Locked");
    assert.ok(locked.json.data.lockedAt);
    assert.equal(locked.json.data.lockedBy, "Alice Medic");
    assert.equal(locked.json.data.payload["eOther.08"], "Alice Medic");
    assert.equal((await call("PATCH", path, { body: { payload: { "ePatient.02": "Late" } } })).status, 400);
    assert.equal((await call("POST", `${path}/status`, { body: { action: "unlock" } })).status, 403);
    const unlocked = await call("POST", `${path}/status`, { role: "admin", body: { action: "unlock" } });
    assert.equal(unlocked.json.data.status, "In Review");
    assert.equal(unlocked.json.data.lockedAt, "");

    assert.equal((await call("POST", `${path}/comments`, { body: { body: "" } })).status, 400);
    assert.equal((await call("POST", `${path}/comments`, { body: { body: "Narrative added." } })).status, 201);
    const comments = (await call("GET", `${path}/comments`)).json.data;
    assert.deepEqual(comments.map((comment) => comment.body), ["Draft: Add the narrative.", "Narrative added."]);
    assert.equal((await call("GET", `${path}/comments`, { tenant: "tenantB" })).status, 404);
    assert.equal((await call("POST", `${path}/comments`, { tenant: "tenantB", body: { body: "x" } })).status, 404);
    assert.equal((await call("POST", `${path}/status`, { tenant: "tenantB", role: "admin", body: { action: "lock" } })).status, 404);
  } finally {
    await close();
  }
});

test("a signature image can be longer than ordinary text fields", () => {
  const graphic = `data:image/png;base64,${"A".repeat(60_000)}`;
  const clean = cleanPayload({ "eOther.SignatureGroup": [{ id: "s1", "eOther.18": graphic, "eOther.20": "B".repeat(5000) }] });
  assert.equal(clean["eOther.SignatureGroup"][0]["eOther.18"].length, graphic.length);
  assert.equal(clean["eOther.SignatureGroup"][0]["eOther.20"].length, 4000);
});

test("deleting hides the report and keeps it in the change log", async () => {
  const { call, close } = await startServer();
  try {
    const created = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    assert.equal((await call("DELETE", `/api/ems/reports/${created.id}`, { role: "admin" })).status, 200);
    assert.equal((await call("GET", `/api/ems/reports/${created.id}`)).status, 404);
    assert.equal((await call("GET", "/api/ems/reports")).json.data.length, 0);
  } finally {
    await close();
  }
});

test("Region VII lists are copied in once per department", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const first = await call("GET", "/api/ems/lists");
    assert.equal(first.status, 200);
    const medications = first.json.data.medications;
    assert.equal(medications.length, DEFAULT_EMS_LIST_ITEMS.filter((item) => item.listKey === "medications").length);
    const fentanyl = medications.find((item) => item.label === "Fentanyl");
    assert.deepEqual(fentanyl.levels, ["ALS"]);
    assert.equal(fentanyl.code, "4337");
    assert.equal(first.json.data.destinations[0].label, "Riverside Medical Center");

    await call("GET", "/api/ems/lists");
    await call("GET", "/api/ems/lists", { tenant: "tenantB" });
    const perTenant = (tenantId) => prisma.tables.emsListItem.filter((row) => row.tenantId === tenantId).length;
    assert.equal(perTenant("tenantA"), DEFAULT_EMS_LIST_ITEMS.length);
    assert.equal(perTenant("tenantB"), DEFAULT_EMS_LIST_ITEMS.length);
  } finally {
    await close();
  }
});

test("settings are cleaned and kept per department", async () => {
  const { call, close } = await startServer();
  try {
    const saved = await call("PUT", "/api/ems/settings", {
      role: "admin",
      body: { agencyName: "Kankakee FD", units: [{ unitId: "M1", capability: "2207015", stateVehicleNumber: "6773-01", extra: "dropped" }], secret: "x" },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.data.agencyName, "Kankakee FD");
    assert.deepEqual(saved.json.data.units, [{ unitId: "M1", callSign: "", capability: "2207015", stateVehicleNumber: "6773-01" }]);
    assert.equal(saved.json.data.secret, undefined);
    assert.equal((await call("GET", "/api/ems/settings", { tenant: "tenantB" })).json.data.agencyName, "");
  } finally {
    await close();
  }
});

test("payload helpers", () => {
  assert.equal(cadTimeToLocal("2026-11-17 13:35:00"), "2026-11-17T13:35:00");
  assert.equal(cadTimeToLocal("2026-11-17T13:35"), "2026-11-17T13:35:00");
  assert.equal(cadTimeToLocal("yesterday"), "");
  assert.deepEqual(payloadFromIncident({ incidentNumber: "", address: "1 Main St", receivedAt: "" }), {
    "eResponse.05": "2205001",
    "eScene.15": "1 Main St",
  });
  assert.deepEqual(cleanPayload({ "custom.note": "  hi  ", "eHistory.06": ["Z88.0", "7052"] }), {
    "custom.note": "hi",
    "eHistory.06": ["Z88.0", "7052"],
  });
  assert.throws(() => cleanPayload({ "ePatient.02": { nested: true } }), /not valid/);
  assert.throws(() => cleanPayload({ "__proto__x": "1" }), /Unknown report field/);
});

test("call addresses split into street, city, state, ZIP and county", async () => {
  assert.deepEqual(splitIncidentAddress("209 S Alma Ave, Kankakee"), { street: "209 S Alma Ave", city: "Kankakee", state: "", zip: "" });
  assert.deepEqual(splitIncidentAddress("209 S ALMA AVE, KANKAKEE, IL 60901"), { street: "209 S ALMA AVE", city: "Kankakee", state: "IL", zip: "60901" });
  assert.deepEqual(splitIncidentAddress("1 Main St, Bourbonnais, IL"), { street: "1 Main St", city: "Bourbonnais", state: "IL", zip: "" });
  assert.deepEqual(splitIncidentAddress("1 Main St"), { street: "1 Main St", city: "", state: "", zip: "" });
  assert.deepEqual(sceneFieldsFromAddress("1 Main St, Kankakee", { state: "IL" }), { "eScene.15": "1 Main St", "eScene.17": "Kankakee", "eScene.18": "17" });
  const found = await sceneFieldsWithLookup("209 S Alma Ave, Kankakee", { state: "IL" }, async () => ({ zip: "60901", county: "17091" }));
  assert.deepEqual(found, { "eScene.15": "209 S Alma Ave", "eScene.17": "Kankakee", "eScene.18": "17", "eScene.19": "60901", "eScene.21": "17091" });
  // A county the chart's pick list lacks is left blank rather than shown as an empty box.
  assert.equal((await sceneFieldsWithLookup("1 A St, Town", {}, async () => ({ county: "17999" })))["eScene.21"], undefined);
  // A failed lookup leaves ZIP and county blank.
  assert.equal((await sceneFieldsWithLookup("1 A St, Town", { state: "IL" }, async () => ({})))["eScene.19"], undefined);
});

test("report numbers can use a 4-digit year, and linking an incident later fills only blank fields", async () => {
  const { prisma, call, close } = await startServer();
  try {
    await call("PUT", "/api/ems/settings", { role: "admin", body: { reportYearFormat: "yyyy", reportNumberDigits: 3, emsSystemCode: "0746", emsSystem: "Riverside Medical Center" } });
    const settings = (await call("GET", "/api/ems/settings", { role: "admin" })).json.data;
    assert.equal(settings.reportYearFormat, "yyyy");
    assert.equal(settings.emsSystemCode, "0746");
    const created = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    assert.equal(created.reportNumber, `20${YEAR}-001`);
    assert.equal((await call("PUT", "/api/ems/settings", { role: "admin", body: { reportYearFormat: "bad", emsSystemCode: "12" } })).json.data.reportYearFormat, "yy");

    prisma.tables.incident.push({ id: "inc2", tenantId: "tenantA", deletedAt: null, incidentNumber: "26-0500", dispatchNumber: "1", address: "540 E Court St, Kankakee", receivedAt: "" });
    await call("PATCH", `/api/ems/reports/${created.id}`, { body: { payload: { "eScene.17": "Bradley" } } });
    const linked = (await call("PATCH", `/api/ems/reports/${created.id}`, { body: { incidentId: "inc2" } })).json.data;
    assert.equal(linked.payload["eScene.15"], "540 E Court St");
    assert.equal(linked.payload["eScene.17"], "Bradley");
    assert.equal(linked.incidentNumber, "26-0500");
  } finally {
    await close();
  }
});

test("an EMS manager can add, change, hide and remove list items, inside their own department", async () => {
  const { call, close } = await startServer();
  try {
    await call("GET", "/api/ems/lists");
    assert.equal(permissionForRequest("PATCH", "/api/ems/lists/abc"), "ems.manage");
    assert.equal(permissionForRequest("DELETE", "/api/ems/lists/abc"), "ems.manage");
    assert.equal((await call("POST", "/api/ems/lists", { role: "admin", body: { listKey: "vehicles", label: "X" } })).status, 400);
    assert.equal((await call("POST", "/api/ems/lists", { role: "admin", body: { listKey: "medications", label: "" } })).status, 400);
    assert.equal((await call("POST", "/api/ems/lists", { role: "admin", body: { listKey: "medications", label: "Fentanyl" } })).status, 400);
    const added = await call("POST", "/api/ems/lists", {
      role: "admin",
      body: { listKey: "medications", label: "Demo Med", code: "123", levels: ["ALS", "Pilot"], details: { routes: { ALS: "1 mg IV", Pilot: "x" }, other: "dropped" } },
    });
    assert.equal(added.status, 200);
    assert.deepEqual(added.json.data.levels, ["ALS"]);
    assert.deepEqual(added.json.data.details, { routes: { ALS: "1 mg IV" } });
    const id = added.json.data.id;

    assert.equal((await call("PATCH", `/api/ems/lists/${id}`, { tenant: "tenantB", role: "admin", body: { enabled: false } })).status, 404);
    assert.equal((await call("PATCH", `/api/ems/lists/${id}`, { role: "admin", body: { enabled: false, listKey: "procedures" } })).json.data.listKey, "medications");
    const visible = (await call("GET", "/api/ems/lists")).json.data.medications.map((item) => item.label);
    assert.ok(!visible.includes("Demo Med"));
    const everything = (await call("GET", "/api/ems/lists?all=1")).json.data.medications.map((item) => item.label);
    assert.ok(everything.includes("Demo Med"));

    const fentanyl = (await call("GET", "/api/ems/lists")).json.data.medications.find((item) => item.label === "Fentanyl");
    assert.equal((await call("DELETE", `/api/ems/lists/${fentanyl.id}`, { tenant: "tenantB", role: "admin" })).status, 404);
    assert.equal((await call("DELETE", `/api/ems/lists/${fentanyl.id}`, { role: "admin" })).status, 200);
    const after = (await call("GET", "/api/ems/lists?all=1")).json.data.medications.map((item) => item.label);
    assert.ok(!after.includes("Fentanyl"), "a removed default item is not copied back in");
  } finally {
    await close();
  }
});

test("hidden fields are saved as a clean list of field keys", async () => {
  const { call, close } = await startServer();
  try {
    const saved = await call("PUT", "/api/ems/settings", { role: "admin", body: { hiddenFields: ["ePatient.10", "ePatient.10", "custom.x", "bad key", 5] } });
    assert.deepEqual(saved.json.data.hiddenFields, ["ePatient.10", "custom.x"]);
  } finally {
    await close();
  }
});

test("the NEMSIS XML export holds the report's elements and stays inside the department", async () => {
  const { call, close } = await startServer();
  try {
    await call("PUT", "/api/ems/settings", { role: "admin", body: { agencyStateId: "1234", agencyNumber: "1234", agencyState: "IL", agencyName: "Test EMS" } });
    const report = (
      await call("POST", "/api/ems/reports", {
        body: {
          payload: {
            "ePatient.02": "Test & Sons",
            "eTimes.03": "2026-07-04T13:05:00",
            "eHistory.06": ["Z88.0", "7052"],
            "custom.note": "app only",
            "eVitals.VitalGroup": [{ id: "v1", "eVitals.06": "120", "custom.tempF": "98.6" }],
          },
        },
      })
    ).json.data;
    const xml = await call("GET", `/api/ems/reports/${report.id}/nemsis.xml`, { role: "admin" });
    assert.equal(xml.status, 200);
    assert.match(xml.headers.get("content-disposition"), /NEMSIS-/);
    assert.match(xml.text, /<dAgency\.01>1234<\/dAgency\.01>/);
    assert.match(xml.text, /<dAgency\.04>17<\/dAgency\.04>/);
    assert.match(xml.text, /<ePatient\.02>Test &amp; Sons<\/ePatient\.02>/);
    assert.match(xml.text, /<eTimes\.03>2026-07-04T13:05:00-05:00<\/eTimes\.03>/);
    assert.equal((xml.text.match(/<eHistory\.06>/g) ?? []).length, 2);
    assert.match(xml.text, /<eVitals\.BloodPressureGroup>\s*<eVitals\.06>120<\/eVitals\.06>/);
    assert.match(xml.text, /<PatientCareReport UUID="[0-9a-f-]{36}">/);
    assert.ok(!xml.text.includes("custom."));
    assert.ok(xml.text.indexOf("<eRecord>") < xml.text.indexOf("<eTimes>") && xml.text.indexOf("<eTimes>") < xml.text.indexOf("<ePatient>"));
    assert.equal((await call("GET", `/api/ems/reports/${report.id}/nemsis.xml`, { tenant: "tenantB", role: "admin" })).status, 404);
  } finally {
    await close();
  }
});

test("the Validate check lists NEMSIS problems for the report and stays inside the department", async () => {
  const { call, close } = await startServer({ realValidate: true });
  try {
    await call("PUT", "/api/ems/settings", { role: "admin", body: { agencyStateId: "1234", agencyNumber: "1234", agencyState: "IL", agencyName: "Test EMS" } });
    const report = (await call("POST", "/api/ems/reports", { body: { payload: { "ePatient.02": "Doe", "eScene.17": "Nowhereville" } } })).json.data;
    const checked = await call("POST", `/api/ems/reports/${report.id}/validate`, { body: {} });
    assert.equal(checked.status, 200);
    const data = checked.json.data;
    assert.equal(data.valid, false, "a nearly empty chart is missing mandatory elements");
    assert.ok(data.counts.error > 0);
    assert.ok(data.issues.some((issue) => issue.source === "xsd" && /eResponse\.05|eDispatch\.01|eTimes\.03/.test(`${issue.element} ${issue.message}`)));
    assert.ok(data.issues.some((issue) => issue.source === "app" && issue.element === "eScene.17"), "an unknown city is reported");
    assert.equal((await call("POST", `/api/ems/reports/${report.id}/validate`, { tenant: "tenantB", body: {} })).status, 404);
    assert.equal((await call("POST", "/api/ems/reports/nope/validate", { body: {} })).status, 404);
  } finally {
    await close();
  }
});

test("local times get the department's UTC offset for the season", () => {
  assert.equal(withOffset("2026-01-15T08:00:00"), "2026-01-15T08:00:00-06:00");
  assert.equal(withOffset("2026-07-15T08:00"), "2026-07-15T08:00:00-05:00");
});

test("agency demographics save inside the department's settings, keep only real DEM elements, and survive a settings save that omits them", async () => {
  const { call, close } = await startServer();
  try {
    const dem = {
      dAgency: {
        v: { "dAgency.09": "9920001", "dAgency.10": ["9920013", "9920019"], "dAgency.bogus": "x", "dAgency.25": "  1801884507 " },
        g: {
          "dAgency.AgencyServiceGroup": [{ id: "not-a-uuid", v: { "dAgency.05": "17", "dAgency.06": ["17091"] } }],
          "dAgency.NotAGroup": [{ v: { a: "b" } }],
        },
      },
      dContact: { g: { "dContact.ContactInfoGroup": [{ id: "da588d6c-03ed-4819-a390-526432741964", v: { "dContact.05": "1340 West North Street", "dContact.05@StreetAddress2": "Suite 119", "dContact.10": ["302-654-8121", ""], "dContact.10@PhoneNumberType": ["9913009", ""] } }] } },
      dBogus: { v: { x: "y" } },
    };
    const saved = (await call("PUT", "/api/ems/settings", { role: "admin", body: { agencyName: "Test Fire", dem } })).json.data.dem;
    assert.equal(saved.dBogus, undefined);
    assert.equal(saved.dAgency.v["dAgency.bogus"], undefined);
    assert.deepEqual(saved.dAgency.v["dAgency.25"], ["1801884507"]);
    assert.deepEqual(saved.dAgency.v["dAgency.10"], ["9920013", "9920019"]);
    assert.equal(saved.dAgency.g["dAgency.NotAGroup"], undefined);
    const service = saved.dAgency.g["dAgency.AgencyServiceGroup"][0];
    assert.match(service.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    assert.deepEqual(service.v["dAgency.06"], ["17091"]);
    const contact = saved.dContact.g["dContact.ContactInfoGroup"][0];
    assert.equal(contact.id, "da588d6c-03ed-4819-a390-526432741964");
    assert.equal(contact.v["dContact.05@StreetAddress2"], "Suite 119");
    assert.deepEqual(contact.v["dContact.10@PhoneNumberType"], ["9913009", ""]);

    // An older page that saves settings without `dem` must not erase it.
    await call("PUT", "/api/ems/settings", { role: "admin", body: { agencyName: "Renamed" } });
    const after = (await call("GET", "/api/ems/settings", { role: "admin" })).json.data;
    assert.equal(after.agencyName, "Renamed");
    assert.equal(after.dem.dAgency.v["dAgency.09"], "9920001");

    // Another department never sees it.
    const other = (await call("GET", "/api/ems/settings", { tenant: "tenantB", role: "admin" })).json.data;
    assert.deepEqual(other.dem, {});
  } finally {
    await close();
  }
});

test("the demographics file downloads and checks for an EMS manager only, with that department's data", async () => {
  const { call, close } = await startServer();
  try {
    await call("PUT", "/api/ems/settings", { role: "admin", body: { agencyStateId: "6773", agencyNumber: "6773", agencyName: "Crescent Fire", agencyState: "IL", dem: { dAgency: { v: { "dAgency.09": "9920001" } } } } });
    const file = await call("GET", "/api/ems/dem.xml", { role: "admin" });
    assert.equal(file.status, 200);
    assert.match(String(file.text ?? file.json ?? ""), /<DEMDataSet[\s\S]*<dAgency\.03>Crescent Fire<\/dAgency\.03>[\s\S]*<dAgency\.09>9920001<\/dAgency\.09>/);
    assert.equal((await call("GET", "/api/ems/dem.xml", { role: "member" })).status, 403);
    const other = await call("GET", "/api/ems/dem.xml", { tenant: "tenantB", role: "admin" });
    assert.doesNotMatch(String(other.text ?? ""), /Crescent Fire/);
    const check = (await call("POST", "/api/ems/dem/validate", { role: "admin", body: {} })).json.data;
    assert.equal(typeof check.valid, "boolean");
    assert.ok(check.issues.length > 0, "an unfinished file should list what is missing");
  } finally {
    await close();
  }
});

test("rows can hold rows (labs > imaging > files) up to three levels, and files get a longer limit", () => {
  const file = `data:image/png;base64,${"A".repeat(300_000)}`;
  const clean = cleanPayload({
    "eLabs.LabGroup": [
      {
        id: "l1",
        "eLabs.01": "2026-12-10T09:00:00",
        "eLabs.LabImageGroup": [{ id: "i1", "eLabs.05": "3405011", "eLabs.WaveformGraphicGroup": [{ id: "w1", "eLabs.07": "png", "eLabs.08": file }] }],
        "eLabs.LabResultGroup": [{ id: "r1", "eLabs.03": "3403001", "eLabs.04": "5.1" }],
      },
    ],
    "eDevice.DeviceGroup": [{ id: "d1", "eDevice.03": ["4103001", "4103005"], "eDevice.05": file }],
  });
  const lab = clean["eLabs.LabGroup"][0];
  assert.equal(lab["eLabs.LabResultGroup"][0]["eLabs.04"], "5.1");
  assert.equal(lab["eLabs.LabImageGroup"][0]["eLabs.WaveformGraphicGroup"][0]["eLabs.08"].length, file.length);
  assert.deepEqual(clean["eDevice.DeviceGroup"][0]["eDevice.03"], ["4103001", "4103005"]);
  const tooDeep = { id: "a", "eLabs.LabImageGroup": [{ id: "b", "eLabs.WaveformGraphicGroup": [{ id: "c", "eLabs.LabResultGroup": [{ id: "d" }] }] }] };
  assert.throws(() => cleanPayload({ "eLabs.LabGroup": [tooDeep] }), /nested too deeply/);
  assert.throws(() => cleanPayload({ "eLabs.LabGroup": [{ id: "a", "bad key": [{ id: "x" }] }] }), /Unknown report field/);
});

test("schedule crew: a 07:00 24-hour shift covers the next morning, saved days win, Kelly day people are off", () => {
  const payload = {
    shiftInformationEntries: [{ shiftType: "A Shift", shiftDuration: 24, recurrence: "Daily", startTime: "07:00" }],
    schedulerApparatusRecords: [{ apparatus: "E1", maximumPersonnel: 3 }],
    schedulerPersonnelRecords: [
      { name: "Pat Driver", shift: "A Shift", apparatusAssignment: "E1", seatRole: "driver" },
      { name: "Sam Medic", shift: "A Shift", apparatusAssignment: "E1", seatRole: "officer" },
      { name: "Lee Other", shift: "B Shift", apparatusAssignment: "E1" },
    ],
  };
  assert.equal(parseAt("nonsense"), null);
  const late = shiftDaysCovering(payload, "2026-12-10T03:15");
  assert.deepEqual(late, [{ shiftType: "A Shift", dateKey: "2026-12-09" }]);
  const day = shiftDaysCovering(payload, "2026-12-10T09:00");
  assert.equal(day[0].dateKey, "2026-12-10");
  const defaults = namesOnUnit({ payload, shiftType: "A Shift", dateKey: "2026-12-10", unitId: "E1" });
  assert.deepEqual([...defaults].sort(), ["Pat Driver", "Sam Medic"]);
  const saved = namesOnUnit({
    payload,
    assignmentsJson: { assignments: { E1: ["Quinn Saved", "", "Quinn Saved"] } },
    shiftType: "A Shift",
    dateKey: "2026-12-10",
    unitId: "E1",
  });
  assert.deepEqual(saved, ["Quinn Saved"]);
  assert.deepEqual(namesOnUnit({ payload, shiftType: "A Shift", dateKey: "2026-12-10", unitId: "NOPE" }), []);
});

test("only crew, EMS reviewers or billing staff can lock; a non-crew member with ems.write cannot", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.accessGrants.push({ tenantId: "tenantA", userId: "bea", permission: "ems.adminFields", effect: "allow" });
    const report = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    const path = `/api/ems/reports/${report.id}`;
    await call("PATCH", path, {
      body: {
        payload: {
          "eCrew.CrewGroup": [
            { id: "c1", "eCrew.01": "Landon Leduke", "eCrew.02": "9925007", "eCrew.03": [] },
            { id: "c2", "eCrew.01": "Bruce Lane", "eCrew.02": "9925005", "eCrew.03": [] },
          ],
        },
      },
    });
    const denied = await call("POST", `${path}/status`, { body: { action: "lock" } });
    assert.equal(denied.status, 403);
    assert.match(denied.json.message, /not on the crew/i);
    assert.equal((await call("GET", path)).json.data.status, "Draft", "a refused lock leaves the chart unlocked");

    const asBilling = await call("POST", `${path}/status`, { user: "bea", body: { action: "lock" } });
    assert.equal(asBilling.status, 200, "billing (admin-only fields) may lock even when not on the crew");
    assert.equal((await call("POST", `${path}/status`, { role: "admin", body: { action: "unlock" } })).status, 200);

    const asReviewer = await call("POST", `${path}/status`, { role: "admin", body: { action: "lock" } });
    assert.equal(asReviewer.status, 200, "EMS reviewer / admin may lock");
  } finally {
    await close();
  }
});

test("a locked chart opens only for reviewers, admin-only-field staff and its crew; the list and patient search hide it from others", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.accessGrants.push({ tenantId: "tenantA", userId: "bea", permission: "ems.adminFields", effect: "allow" });
    const payload = {
      "ePatient.02": "Lockcase",
      "ePatient.17": "1950-05-05",
      "eCrew.CrewGroup": [{ id: "c1", "eCrew.01": "Alice Medic", "eCrew.02": "9925007", "eCrew.03": [] }],
    };
    const report = (await call("POST", "/api/ems/reports", { body: { payload, summary: { patientLastName: "Lockcase" } } })).json.data;
    const path = `/api/ems/reports/${report.id}`;
    assert.equal((await call("GET", path, { user: "dana" })).status, 200, "an unlocked chart opens for any EMS member");
    assert.equal((await call("POST", `${path}/status`, { body: { action: "lock" } })).status, 200);

    assert.equal((await call("GET", path)).status, 200, "crew member");
    assert.equal((await call("GET", path, { user: "dana" })).status, 403);
    assert.equal((await call("GET", `${path}/history`, { user: "dana" })).status, 403);
    assert.equal((await call("GET", `${path}/comments`, { user: "dana" })).status, 403);
    assert.equal((await call("POST", `${path}/validate`, { user: "dana" })).status, 403);
    assert.equal((await call("GET", "/api/ems/reports", { user: "dana" })).json.data.length, 0);
    assert.equal((await call("POST", "/api/ems/patients/search", { body: { lastName: "lockcase", dob: "1950-05-05" }, user: "dana" })).json.data.length, 0);
    assert.equal((await call("GET", "/api/ems/reports")).json.data.length, 1);
    assert.equal((await call("GET", path, { user: "dana", role: "admin" })).status, 200, "reviewer");
    assert.equal((await call("GET", path, { user: "bea" })).status, 200, "admin-only-field staff");
    assert.equal((await call("GET", path, { tenant: "tenantB", role: "admin" })).status, 404);
  } finally {
    await close();
  }
});

test("admin-only fields: crews cannot change them, billing staff can (also after lock, and only those), reviewers edit locked charts", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.accessGrants.push({ tenantId: "tenantA", userId: "bea", permission: "ems.adminFields", effect: "allow" });
    assert.deepEqual((await call("GET", "/api/ems/settings")).json.data.adminOnlyFields, ["ePayment.01", "ePayment.50"]);
    const created = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    const path = `/api/ems/reports/${created.id}`;
    const read = async () => (await call("GET", path, { role: "admin" })).json.data;

    await call("PATCH", path, { body: { payload: { ...created.payload, "ePatient.02": "Crewtyped", "ePayment.01": "2601005" } } });
    let current = await read();
    assert.equal(current.payload["ePatient.02"], "Crewtyped");
    assert.equal(current.payload["ePayment.01"], undefined, "a crew member cannot set an admin-only field");

    await call("PATCH", path, { user: "bea", body: { payload: { ...current.payload, "ePayment.01": "2601005" } } });
    current = await read();
    assert.equal(current.payload["ePayment.01"], "2601005");
    await call("PATCH", path, { body: { payload: { ...current.payload, "ePayment.01": "" } } });
    assert.equal((await read()).payload["ePayment.01"], "2601005", "a crew save keeps the billing answer");

    await call("PATCH", path, {
      body: {
        payload: {
          ...(await read()).payload,
          "eCrew.CrewGroup": [{ id: "c1", "eCrew.01": "Alice Medic", "eCrew.02": "9925007", "eCrew.03": [] }],
        },
      },
    });
    assert.equal((await call("POST", `${path}/status`, { body: { action: "lock" } })).status, 200);
    current = await read();
    const billing = await call("PATCH", path, { user: "bea", body: { payload: { ...current.payload, "ePayment.50": "2650001", "ePatient.02": "Changed" } } });
    assert.equal(billing.status, 200);
    assert.equal(billing.json.data.payload["ePayment.50"], "2650001");
    assert.equal(billing.json.data.payload["ePatient.02"], "Crewtyped", "billing staff change only admin-only fields on a locked chart");
    assert.equal((await call("PATCH", path, { user: "bea", body: { incidentId: "" } })).status, 400);
    assert.equal((await call("PATCH", path, { body: { payload: current.payload } })).status, 400);
    const adminReview = await call("PATCH", path, {
      role: "admin",
      body: { payload: { ...billing.json.data.payload, "ePatient.02": "Admin" } },
    });
    assert.equal(adminReview.status, 200);
    assert.equal(adminReview.json.data.payload["ePatient.02"], "Admin", "locking opens a Documentation review, so a QM reviewer (admin) may fix any field (16.1)");
    const crewLocked = await call("PATCH", path, { body: { payload: { ...adminReview.json.data.payload, "ePatient.02": "Crew again" } } });
    assert.equal(crewLocked.status, 400, "the crew still cannot edit a locked chart");
    const adminBilling = await call("PATCH", path, {
      role: "admin",
      body: { payload: { ...adminReview.json.data.payload, "ePayment.01": "2601001" } },
    });
    assert.equal(adminBilling.status, 200);
    assert.equal(adminBilling.json.data.payload["ePayment.01"], "2601001", "admins may still change admin-only fields while locked");
    assert.equal((await call("POST", `${path}/status`, { role: "admin", body: { action: "unlock" } })).status, 200);
    const afterUnlock = await call("PATCH", path, {
      role: "admin",
      body: { payload: { ...(await read()).payload, "ePatient.02": "Admin" } },
    });
    assert.equal(afterUnlock.status, 200);
    assert.equal(afterUnlock.json.data.payload["ePatient.02"], "Admin", "after unlock, admins can edit again");

    await call("PUT", "/api/ems/settings", { role: "admin", body: { adminOnlyFields: ["ePayment.01", "custom.x", "bad"] } });
    assert.deepEqual((await call("GET", "/api/ems/settings")).json.data.adminOnlyFields, ["ePayment.01"]);
  } finally {
    await close();
  }
});

test("only an admin changes the incident a chart is linked to; crews may link a chart that has none", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.tables.incident.push(
      { id: "inc1", tenantId: "tenantA", deletedAt: null, incidentNumber: "1", address: "", receivedAt: "" },
      { id: "inc2", tenantId: "tenantA", deletedAt: null, incidentNumber: "2", address: "", receivedAt: "" },
    );
    const created = (await call("POST", "/api/ems/reports", { body: {} })).json.data;
    const path = `/api/ems/reports/${created.id}`;
    assert.equal((await call("PATCH", path, { body: { incidentId: "inc1" } })).status, 200);
    assert.equal((await call("PATCH", path, { body: { incidentId: "inc2" } })).status, 403);
    assert.equal((await call("PATCH", path, { role: "admin", body: { incidentId: "inc2" } })).json.data.incidentId, "inc2");
  } finally {
    await close();
  }
});

test("locked-chart change entries show old and new values (16.1)", () => {
  assert.equal(lockedChangeEntry("ePayment.01", "", "2601001", " (Billing review)"), 'ePayment.01 = (blank) → "2601001" (Billing review)');
  assert.match(lockedChangeEntry("eVitals.VitalGroup", [{}], [{}, {}]), /1 row\(s\) → 2 row\(s\)/);
});
