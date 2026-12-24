import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { permissionForRequest } from "../auth/permissions.mjs";
import { register as registerCustomFields } from "./customFields.mjs";
import { register as registerEms } from "./ems.mjs";
import { cleanQmLists, editRuleFor, register as registerQm, reviewEditAllows, ruleAllowsKey } from "./emsQm.mjs";

const TABLES = [
  "emsReport",
  "emsReportChange",
  "emsAccessLog",
  "emsListItem",
  "emsAgencySettings",
  "incident",
  "comment",
  "emsQmReviewType",
  "emsQmReview",
  "emsQmFeedback",
  "emsQmNote",
  "emsQmMessage",
  "customFieldDefinition",
  "customFieldPlacement",
  "customFieldValue",
  "user",
  "group",
  "groupMember",
  "accessGrant",
  "rolePermission",
  "notification",
  "outboundMessage",
  "notificationRule",
  "notificationPreference",
  "personnelDetails",
];

/** In-memory Prisma stand-in: equality, null, { in: [...] } and OR filters; relation filters are ignored. */
function createFakePrisma() {
  const tables = Object.fromEntries(TABLES.map((name) => [name, []]));
  let nextId = 1;
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (key === "OR") return expected.some((condition) => matches(row, condition));
      if (expected === null) return row[key] == null;
      if (expected && typeof expected === "object" && !(expected instanceof Date)) {
        if (Array.isArray(expected.in)) return expected.in.includes(row[key]);
        return true;
      }
      return row[key] === expected;
    });
  const stamp = (data) => ({ id: `id${nextId++}`, deletedAt: null, createdAt: new Date(Date.now() + nextId), updatedAt: new Date(), ...data });
  const unique = {
    emsReport: (row, data) => row.tenantId === data.tenantId && row.reportNumber === data.reportNumber,
    emsQmReview: (row, data) =>
      row.tenantId === data.tenantId &&
      ((row.reportId === data.reportId && row.reviewTypeId === data.reviewTypeId) || row.reviewNumber === data.reviewNumber),
  };
  const model = (name) => ({
    findMany: async ({ where } = {}) => tables[name].filter((row) => matches(row, where)),
    findFirst: async ({ where } = {}) => tables[name].find((row) => matches(row, where)) ?? null,
    findUnique: async ({ where } = {}) => tables[name].find((row) => matches(row, where)) ?? null,
    create: async ({ data }) => {
      if (unique[name] && tables[name].some((row) => unique[name](row, data))) throw Object.assign(new Error("unique"), { code: "P2002" });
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
    deleteMany: async ({ where }) => {
      const before = tables[name].length;
      tables[name] = tables[name].filter((row) => !matches(row, where));
      return { count: before - tables[name].length };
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
    departmentDetails: {
      findUnique: async () => ({ payloadJson: { userFullNames: { alice: "Alice Medic", bob: "Bob Basic", rita: "Rita Reviewer" } } }),
    },
    notificationSettings: { findUnique: async () => null },
    tenantMessagingSettings: { findUnique: async () => null },
  };
  for (const name of TABLES) prisma[name] = model(name);
  return prisma;
}

async function startServer() {
  const prisma = createFakePrisma();
  for (const tenantId of ["tenantA", "tenantB"]) {
    for (const [username, role] of [
      ["alice", "user"],
      ["bob", "user"],
      ["rita", "admin"],
      ["carol", "user"],
    ]) {
      prisma.tables.user.push({ id: `${tenantId}-${username}`, tenantId, username, role });
    }
  }
  const app = express();
  app.use(express.json({ limit: "4mb" }));
  app.use((request, _response, next) => {
    const tenant = request.get("x-tenant");
    const user = request.get("x-user") || "alice";
    request.tenant = { id: tenant, slug: tenant };
    request.auth = { userId: `${tenant}-${user}`, username: user, role: request.get("x-role") || "user" };
    next();
  });
  const validate = async () => ({ issues: [], skipped: [] });
  registerEms(app, prisma, { addressLookup: async () => ({}), validate });
  registerQm(app, prisma);
  registerCustomFields(app, prisma);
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

const ADMIN = { user: "rita", role: "admin" };
const CREW = { "eCrew.CrewGroup": [{ id: "c1", "eCrew.01": "Alice Medic" }] };

async function lockedChart(call, extra = {}) {
  const created = await call("POST", "/api/ems/reports", { body: { payload: { ...CREW, ...extra } } });
  assert.equal(created.status, 201);
  const locked = await call("POST", `/api/ems/reports/${created.json.data.id}/status`, { body: { action: "lock" } });
  assert.equal(locked.status, 200, JSON.stringify(locked.json));
  return locked.json.data;
}

test("QM and custom-field routes map to the right permissions", () => {
  assert.equal(permissionForRequest("GET", "/api/ems/qm/reviews"), "ems.qm.clinical");
  assert.equal(permissionForRequest("PATCH", "/api/ems/qm/reviews/abc"), "ems.qm.clinical");
  assert.equal(permissionForRequest("POST", "/api/ems/qm/reviews/abc/feedback"), "ems.qm.clinical");
  assert.equal(permissionForRequest("GET", "/api/ems/qm/settings"), null);
  assert.equal(permissionForRequest("PUT", "/api/ems/qm/settings"), "ems.manage");
  assert.equal(permissionForRequest("GET", "/api/ems/reports/abc/qm"), "ems.write");
  assert.equal(permissionForRequest("GET", "/api/ems/needs-fix"), "ems.write");
  assert.equal(permissionForRequest("GET", "/api/custom-fields/values"), "incidents.view");
  assert.equal(permissionForRequest("PUT", "/api/custom-fields/values"), "reports.edit");
  assert.equal(permissionForRequest("GET", "/api/custom-fields"), null);
});

test("locking creates the auto Documentation review, numbered per department and invisible to another department", async () => {
  const { call, close } = await startServer();
  try {
    const chart = await lockedChart(call);
    const list = await call("GET", "/api/ems/qm/reviews", ADMIN);
    assert.equal(list.status, 200);
    assert.equal(list.json.data.reviews.length, 1);
    const review = list.json.data.reviews[0];
    assert.equal(review.reviewTypeName, "Documentation");
    assert.equal(review.reviewNumber, 1);
    assert.equal(review.status, "In Progress");
    assert.equal(review.reportId, chart.id);

    const other = await call("GET", "/api/ems/qm/reviews", { ...ADMIN, tenant: "tenantB" });
    assert.equal(other.json.data.reviews.length, 0);
    assert.equal((await call("GET", `/api/ems/qm/reviews/${review.id}`, { ...ADMIN, tenant: "tenantB" })).status, 404);

    const detail = await call("GET", `/api/ems/qm/reviews/${review.id}`, ADMIN);
    assert.equal(detail.status, 200);
    assert.equal(detail.json.data.summary.leadProvider, "Alice Medic");
    assert.deepEqual(
      detail.json.data.statuses.map((status) => status.name),
      ["In Progress", "Info Needed", "Approved", "Approved - Do Not Bill"],
    );
    // Clinical is hidden until Documentation is finished; Billing stays addable.
    assert.deepEqual(
      detail.json.data.addableTypes.map((type) => type.name).sort(),
      ["Billing"],
    );

    const added = await call("POST", "/api/ems/qm/reviews", { ...ADMIN, body: { reportId: chart.id, reviewTypeId: detail.json.data.addableTypes[0].id } });
    assert.equal(added.status, 201);
    assert.equal(added.json.data.reviewNumber, 2);
    assert.equal(added.json.data.reviewTypeName, "Billing");
  } finally {
    await close();
  }
});

test("Clinical opens only after Documentation is finished, and Documentation/Clinical names stay locked", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const chart = await lockedChart(call);
    const list = await call("GET", "/api/ems/qm/reviews", ADMIN);
    const documentation = list.json.data.reviews.find((review) => review.reviewTypeName === "Documentation");
    const settings = await call("GET", "/api/ems/qm/settings", ADMIN);
    const clinicalType = settings.json.data.reviewTypes.find((type) => type.name === "Clinical");
    const documentationType = settings.json.data.reviewTypes.find((type) => type.name === "Documentation");

    const tooSoon = await call("POST", "/api/ems/qm/reviews", { ...ADMIN, body: { reportId: chart.id, reviewTypeId: clinicalType.id } });
    assert.equal(tooSoon.status, 400);
    assert.match(tooSoon.json.message, /Documentation/);
    assert.equal(prisma.tables.emsQmReview.filter((row) => row.reviewTypeId === clinicalType.id).length, 0);

    const approved = await call("PATCH", `/api/ems/qm/reviews/${documentation.id}`, { ...ADMIN, body: { status: "Approved" } });
    assert.equal(approved.status, 200);
    const after = await call("GET", "/api/ems/qm/reviews", ADMIN);
    assert.ok(after.json.data.reviews.some((review) => review.reviewTypeName === "Clinical"));

    const detail = await call("GET", `/api/ems/qm/reviews/${documentation.id}`, ADMIN);
    assert.equal(detail.json.data.addableTypes.some((type) => type.name === "Clinical"), false, "Clinical already exists");

    const rename = await call("PUT", "/api/ems/qm/settings", {
      ...ADMIN,
      body: {
        reviewTypes: settings.json.data.reviewTypes.map((type) => ({
          ...type,
          name: type.id === documentationType.id ? "Docs" : type.name,
        })),
        feedbackCategories: ["Signatures"],
        ratings: ["Meets Standard"],
      },
    });
    assert.equal(rename.status, 400);
    assert.match(rename.json.message, /cannot be renamed/);

    const remove = await call("PUT", "/api/ems/qm/settings", {
      ...ADMIN,
      body: {
        reviewTypes: settings.json.data.reviewTypes.filter((type) => type.name !== "Clinical"),
        feedbackCategories: ["Signatures"],
        ratings: ["Meets Standard"],
      },
    });
    assert.equal(remove.status, 400);
    assert.match(remove.json.message, /cannot be removed/);

    const otherChart = await lockedChart(call);
    const otherDoc = (await call("GET", "/api/ems/qm/reviews", ADMIN)).json.data.reviews.find(
      (review) => review.reportId === otherChart.id && review.reviewTypeName === "Documentation",
    );
    assert.equal((await call("PATCH", `/api/ems/qm/reviews/${otherDoc.id}`, { ...ADMIN, body: { status: "Approved - Do Not Bill" } })).status, 200);
    assert.ok(
      (await call("GET", "/api/ems/qm/reviews", ADMIN)).json.data.reviews.some(
        (review) => review.reportId === otherChart.id && review.reviewTypeName === "Clinical",
      ),
    );
  } finally {
    await close();
  }
});

test("Info Needed needs feedback, reopens the chart for its crew only, alerts the author, and re-lock returns it In Progress", async ({ signal }) => {
  void signal;
  const { prisma, call, close } = await startServer();
  try {
    const chart = await lockedChart(call);
    const review = (await call("GET", "/api/ems/qm/reviews", ADMIN)).json.data.reviews[0];
    const url = `/api/ems/qm/reviews/${review.id}`;

    const tooSoon = await call("PATCH", url, { ...ADMIN, body: { status: "Info Needed" } });
    assert.equal(tooSoon.status, 400);
    assert.match(tooSoon.json.message, /feedback/);

    assert.equal((await call("POST", `${url}/feedback`, { ...ADMIN, body: { category: "Not a category", text: "x" } })).status, 400);
    assert.equal((await call("POST", `${url}/feedback`, { ...ADMIN, body: { category: "Insufficient Narrative", text: "Add the transport details." } })).status, 201);
    assert.equal((await call("POST", `${url}/notes`, { ...ADMIN, body: { text: "Reviewer-only note" } })).status, 201);

    const sent = await call("PATCH", url, { ...ADMIN, body: { status: "Info Needed" } });
    assert.equal(sent.status, 200);
    assert.equal(sent.json.data.reportStatus, "Info Needed");
    assert.ok(prisma.tables.emsQmFeedback.every((row) => row.sentToCrewAt instanceof Date));
    const alert = prisma.tables.notification.find((row) => row.eventKey === "ems.qmInfoNeeded");
    assert.equal(alert?.userId, "tenantA-alice");
    assert.doesNotMatch(alert.body, /Alice|Medic/);

    // Someone not on the crew can't open it; the crew can, sees the feedback but never the notes.
    assert.equal((await call("GET", `/api/ems/reports/${chart.id}`, { user: "bob" })).status, 403);
    const opened = await call("GET", `/api/ems/reports/${chart.id}`);
    assert.equal(opened.json.data.viewerCanEdit, true);
    const crewView = await call("GET", `/api/ems/reports/${chart.id}/qm`);
    assert.equal(crewView.json.data.feedback.length, 1);
    assert.equal(JSON.stringify(crewView.json.data).includes("Reviewer-only"), false);
    assert.equal((await call("POST", `/api/ems/reports/${chart.id}/qm/messages`, { body: { text: "Fixed the narrative." } })).status, 201);
    const fix = await call("GET", "/api/ems/needs-fix");
    assert.deepEqual(fix.json.data.map((row) => row.id), [chart.id]);
    assert.equal((await call("GET", "/api/ems/needs-fix", { user: "bob" })).json.data.length, 0);

    const edited = await call("PATCH", `/api/ems/reports/${chart.id}`, { body: { payload: { ...CREW, "eNarrative.01": "Transported to Riverside." } } });
    assert.equal(edited.status, 200);
    const relocked = await call("POST", `/api/ems/reports/${chart.id}/status`, { body: { action: "lock" } });
    assert.equal(relocked.status, 200);
    assert.equal(relocked.json.data.status, "Locked");
    const after = await call("GET", url, ADMIN);
    assert.equal(after.json.data.review.status, "In Progress");
    assert.equal(after.json.data.messages.length, 1);
    assert.equal(prisma.tables.emsQmReview.length, 1, "re-lock does not create a second Documentation review");
  } finally {
    await close();
  }
});

test("review types limited to a reviewer group are hidden from people outside it", async () => {
  const { prisma, call, close } = await startServer();
  try {
    await lockedChart(call);
    prisma.tables.group.push({ id: "g-billing", tenantId: "tenantA", name: "Billing", deletedAt: null });
    const settings = await call("GET", "/api/ems/qm/settings", ADMIN);
    const types = settings.json.data.reviewTypes.map((type) => ({
      ...type,
      autoCreateOnLock: true,
      reviewerGroupIds: type.name === "Billing" ? ["g-billing"] : [],
    }));
    const saved = await call("PUT", "/api/ems/qm/settings", { ...ADMIN, body: { reviewTypes: types, feedbackCategories: ["Signatures"], ratings: ["Meets Standard"] } });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    await lockedChart(call);

    const adminList = await call("GET", "/api/ems/qm/reviews", ADMIN);
    assert.ok(adminList.json.data.reviews.some((review) => review.reviewTypeName === "Billing"));
    const carol = await call("GET", "/api/ems/qm/reviews", { user: "carol" });
    assert.equal(carol.json.data.reviews.some((review) => review.reviewTypeName === "Billing"), false);
    const billing = adminList.json.data.reviews.find((review) => review.reviewTypeName === "Billing");
    assert.equal((await call("GET", `/api/ems/qm/reviews/${billing.id}`, { user: "carol" })).status, 403);

    prisma.tables.groupMember.push({ id: "m1", tenantId: "tenantA", groupId: "g-billing", userId: "tenantA-carol" });
    const member = await call("GET", "/api/ems/qm/reviews", { user: "carol" });
    assert.ok(member.json.data.reviews.some((review) => review.reviewTypeName === "Billing"));

    // Only an admin assigns to someone else; a reviewer can claim for themselves.
    assert.equal((await call("PATCH", `/api/ems/qm/reviews/${billing.id}`, { user: "carol", body: { reviewerUserId: "tenantA-rita" } })).status, 403);
    const rating = await call("PATCH", `/api/ems/qm/reviews/${billing.id}`, { user: "carol", body: { rating: "Meets Standard" } });
    assert.equal(rating.status, 200);
    assert.equal((await call("PATCH", `/api/ems/qm/reviews/${billing.id}`, { user: "carol", body: { rating: "Great" } })).status, 400);
  } finally {
    await close();
  }
});

test("a Clinical-only reviewer sees and works only Clinical reviews, and cannot be given the others", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const chart = await lockedChart(call);
    const first = (await call("GET", "/api/ems/qm/reviews", ADMIN)).json.data.reviews[0];
    assert.equal(first.reviewTypeName, "Documentation");
    assert.equal((await call("PATCH", `/api/ems/qm/reviews/${first.id}`, { ...ADMIN, body: { status: "Approved" } })).status, 200);
    const clinicalRow = (await call("GET", "/api/ems/qm/reviews", ADMIN)).json.data.reviews.find((review) => review.reviewTypeName === "Clinical");
    assert.ok(clinicalRow, "Approving Documentation opens Clinical");
    const clinical = { json: { data: clinicalRow }, status: 200 };
    const documentation = first;
    const detail = await call("GET", `/api/ems/qm/reviews/${first.id}`, ADMIN);
    assert.equal(detail.json.data.addableTypes.some((type) => type.name === "Billing"), true);

    prisma.tables.accessGrant.push({ id: "gr1", tenantId: "tenantA", permission: "ems.qm.clinical", effect: "allow", userId: "tenantA-carol", groupId: null });

    const list = await call("GET", "/api/ems/qm/reviews", { user: "carol" });
    assert.deepEqual(list.json.data.reviews.map((review) => review.reviewTypeName), ["Clinical"]);
    assert.deepEqual(list.json.data.reviewTypes.map((type) => type.name), ["Clinical"]);

    assert.equal((await call("GET", `/api/ems/qm/reviews/${documentation.id}`, { user: "carol" })).status, 403);
    assert.equal((await call("POST", `/api/ems/qm/reviews/${documentation.id}/feedback`, { user: "carol", body: { category: "Signatures", text: "x" } })).status, 403);
    assert.equal((await call("POST", "/api/ems/qm/reviews", { user: "carol", body: { reportId: chart.id, reviewTypeId: detail.json.data.addableTypes.find((type) => type.name === "Billing").id } })).status, 400);

    const open = await call("GET", `/api/ems/qm/reviews/${clinical.json.data.id}`, { user: "carol" });
    assert.equal(open.status, 200);
    assert.equal(open.json.data.viewerClinicalOnly, true);
    assert.equal(open.json.data.canAssign, false);
    assert.deepEqual(open.json.data.otherReviews.map((entry) => entry.reviewTypeName), ["Clinical"]);
    assert.deepEqual(open.json.data.addableTypes, []);
    assert.equal((await call("GET", `/api/ems/qm/reviews/${first.id}`, ADMIN)).json.data.viewerClinicalOnly, false);

    assert.equal((await call("PATCH", `/api/ems/qm/reviews/${clinical.json.data.id}`, { user: "carol", body: { reviewerUserId: "me" } })).status, 200);
    assert.equal((await call("POST", `/api/ems/qm/reviews/${clinical.json.data.id}/notes`, { user: "carol", body: { text: "Looks right." } })).status, 201);

    const people = await call("GET", "/api/ems/qm/people", ADMIN);
    assert.equal(people.json.data.find((person) => person.userId === "tenantA-carol")?.clinicalOnly, true);
    assert.equal(people.json.data.find((person) => person.userId === "tenantA-rita")?.clinicalOnly, false);
    const wrongType = await call("PATCH", `/api/ems/qm/reviews/${documentation.id}`, { ...ADMIN, body: { reviewerUserId: "tenantA-carol" } });
    assert.equal(wrongType.status, 400);
    assert.match(wrongType.json.message, /Clinical/);

    const otherDepartment = await call("GET", "/api/ems/qm/reviews", { user: "carol", tenant: "tenantB" });
    assert.equal(otherDepartment.json.data.reviews.length, 0, "the grant does not reach another department");
  } finally {
    await close();
  }
});

test("a custom field shared by NERIS and EMS: new charts copy the answer, started charts Sync, chart edits update the shared answer", async () => {
  const { prisma, call, close } = await startServer();
  try {
    prisma.tables.incident.push({ id: "inc1", tenantId: "tenantA", incidentNumber: "26-100", address: "", deletedAt: null, receivedAt: "" });
    prisma.tables.incident.push({ id: "incB", tenantId: "tenantB", incidentNumber: "26-100", address: "", deletedAt: null, receivedAt: "" });
    assert.equal((await call("POST", "/api/custom-fields/definitions", { body: { label: "District", kind: "text" } })).status, 403);
    const definition = await call("POST", "/api/custom-fields/definitions", { ...ADMIN, body: { label: "District", kind: "select", options: ["North", "South"] } });
    assert.equal(definition.status, 201);
    assert.equal(definition.json.data.chartKey, "custom.cf.district");
    const definitionId = definition.json.data.id;
    for (const [module, sectionId, label] of [
      ["neris", "core", "District"],
      ["ems", "incident", "In District Engine Response"],
    ]) {
      const placed = await call("POST", "/api/custom-fields/placements", { ...ADMIN, body: { definitionId, module, sectionId, groupId: "response", label } });
      assert.equal(placed.status, 201);
    }
    const started = await call("POST", "/api/ems/reports", { body: { incidentId: "inc1", payload: CREW } });

    assert.equal((await call("PUT", "/api/custom-fields/values", { tenant: "tenantB", ...ADMIN, body: { incidentId: "inc1", values: { [definitionId]: "North" } } })).status, 400);
    const neris = await call("PUT", "/api/custom-fields/values", { ...ADMIN, body: { incidentId: "inc1", values: { [definitionId]: "North" } } });
    assert.equal(neris.json.data[definitionId], "North");

    const fresh = await call("POST", "/api/ems/reports", { body: { incidentId: "inc1" } });
    assert.equal(fresh.json.data.payload["custom.cf.district"], "North");

    const changes = await call("GET", `/api/ems/reports/${started.json.data.id}/custom-sync`);
    assert.deepEqual(changes.json.data, [{ key: "custom.cf.district", label: "In District Engine Response", chartValue: "", sharedValue: "North" }]);
    const synced = await call("POST", `/api/ems/reports/${started.json.data.id}/custom-sync`);
    assert.equal(synced.json.data.payload["custom.cf.district"], "North");

    const edited = await call("PATCH", `/api/ems/reports/${fresh.json.data.id}`, { body: { payload: { ...fresh.json.data.payload, "custom.cf.district": "South" } } });
    assert.equal(edited.status, 200);
    assert.equal((await call("GET", "/api/custom-fields/values?incidentId=inc1")).json.data[definitionId], "South");
    assert.equal((await call("GET", `/api/ems/reports/${started.json.data.id}/custom-sync`)).json.data[0].sharedValue, "South");

    assert.deepEqual((await call("GET", "/api/custom-fields", { tenant: "tenantB" })).json.data, []);
    assert.equal((await call("GET", "/api/custom-fields/values?incidentId=inc1", { tenant: "tenantB" })).status, 404);
  } finally {
    await close();
  }
});

test("Edit Fields settings keep quick buttons, required and required-when rules, and drop bad keys", async () => {
  const { call, close } = await startServer();
  try {
    const saved = await call("PUT", "/api/ems/settings", {
      ...ADMIN,
      body: {
        hiddenFields: ["eResponse.16", "eScene.13"],
        requiredFields: ["eScene.13", "eResponse.15", "not a key"],
        requiredWhen: {
          "eScene.10": { key: "eScene.09", values: ["Y92.239"] },
          "eResponse.16": { key: "eScene.09", values: ["Y92.239"] },
          bad: { key: "x", values: ["1"] },
        },
        fieldButtons: { "eResponse.05": { mode: "buttons", codes: ["2205001", "2205003", "2205013", "2205005", "2205007"] }, "eScene.06": { mode: "dropdown" } },
      },
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.json.data.requiredFields, ["eResponse.15"], "hidden fields cannot also be required");
    assert.deepEqual(saved.json.data.requiredWhen, { "eScene.10": { key: "eScene.09", values: ["Y92.239"] } });
    assert.ok(!saved.json.data.requiredWhen["eResponse.16"]);
    assert.equal(saved.json.data.fieldButtons["eResponse.05"].codes.length, 4);
    assert.deepEqual(saved.json.data.fieldButtons["eScene.06"], { mode: "dropdown", codes: [] });
    assert.equal(saved.json.data.qm.ratings.length, 3);
  } finally {
    await close();
  }
});

test("review edit rules: defaults, saved lists and never-editable keys (16.1)", () => {
  const lists = cleanQmLists({});
  assert.deepEqual(editRuleFor(lists, "Documentation"), { mode: "all", fields: [] });
  assert.deepEqual(editRuleFor(lists, "Billing"), { mode: "list", fields: ["ePayment.*"] });
  assert.deepEqual(editRuleFor(lists, "Clinical"), { mode: "none", fields: [] });
  const saved = cleanQmLists({ editFieldsByType: { billing: { mode: "list", fields: ["eDisposition.*", "ePayment.01", "bad key", "eRecord.01"] } } });
  const rule = editRuleFor(saved, "Billing");
  assert.equal(ruleAllowsKey(rule, "eDisposition.12"), true);
  assert.equal(ruleAllowsKey(rule, "ePayment.01"), true);
  assert.equal(ruleAllowsKey(rule, "ePayment.50"), false);
  assert.equal(rule.fields.includes("bad key"), false);
  assert.equal(reviewEditAllows({ all: true, fields: [], typeNames: ["Documentation"] }, "eRecord.01"), false);
  assert.equal(reviewEditAllows({ all: true, fields: [], typeNames: ["Documentation"] }, "eVitals.VitalGroup"), true);
});
