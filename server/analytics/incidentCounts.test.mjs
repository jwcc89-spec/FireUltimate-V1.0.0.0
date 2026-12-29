import assert from "node:assert/strict";
import test from "node:test";
import { incidentCounts, loadCalls, readFilters } from "./incidentCounts.mjs";

/** In-memory stand-in for the four reads. Every query must name one department. */
function fakePrisma(tables) {
  const queries = [];
  const matches = (row, where) =>
    Object.entries(where).every(([key, expected]) => {
      if (expected === null) return row[key] == null;
      if (expected && typeof expected === "object") return expected.in.includes(row[key]);
      return row[key] === expected;
    });
  const read = (name, where) => {
    queries.push({ name, where });
    return tables[name].filter((row) => matches(row, where));
  };
  return {
    queries,
    incident: { findMany: async ({ where }) => read("incident", where) },
    nerisDraft: { findMany: async ({ where }) => read("nerisDraft", where) },
    emsReport: { findMany: async ({ where }) => read("emsReport", where) },
    departmentDetails: { findUnique: async ({ where }) => read("departmentDetails", where)[0] ?? null },
  };
}

const incident = (id, tenantId, receivedAt, more = {}) => ({
  id,
  tenantId,
  incidentNumber: `N-${id}`,
  incidentType: "",
  stillDistrict: "",
  assignedUnits: "",
  receivedAt,
  deletedAt: null,
  ...more,
});
const draft = (callNumber, tenantId, formValues, more = {}) => ({ callNumber, tenantId, payload: { formValues, ...more } });
const chart = (incidentId, tenantId, level, more = {}, row = {}) => ({
  incidentId,
  tenantId,
  unit: "",
  deletedAt: null,
  payload: { ...(level ? { "eDisposition.32": level } : {}), ...more },
  ...row,
});
const units = (...list) => JSON.stringify(list);

/**
 * Department A, counted by hand:
 *   a1 12/01 08:00 MEDICAL illness, M1, ALS chart + BLS chart, last unit clear 09:00           60 min
 *   a2 12/01 23:50 MEDICAL illness, M1, BLS chart, clear 00:20 (no date, past midnight)        30 min
 *   a3 12/02 12:00 FIRE structure, E1 + T2, T2 canceled en route, E1 clear 14:00              120 min
 *   a4 12/03 06:59 CAD type "Lift Assist", no NERIS type, no chart, CAD close only 07:29       30 min
 *   a5 12/04 10:00 no NERIS type, chart without a level, unit clear typed before the call       none
 *   a6 no received time, no type                                                             undated
 *   a7 11/30 12:00 MEDICAL illness, outside December                                          no clear
 *   a8 deleted
 */
function twoDepartments() {
  const ILLNESS = "MEDICAL||ILLNESS||SICK_CASE";
  return {
    incident: [
      incident("a1", "A", "2026-12-01 08:00:00", { incidentType: "Sick Person", stillDistrict: "North", assignedUnits: "M1, E1" }),
      incident("a2", "A", "2026-12-01T23:50:00", { stillDistrict: "South", assignedUnits: "Medic 1" }),
      incident("a3", "A", "2026-12-02 12:00:00", { incidentType: "Structure Fire", stillDistrict: "North" }),
      incident("a4", "A", "2026-12-03 06:59:00", { incidentType: "Lift Assist", assignedUnits: "E1" }),
      incident("a5", "A", "2026-12-04 10:00:00"),
      incident("a6", "A", ""),
      incident("a7", "A", "2026-11-30 12:00:00"),
      incident("a8", "A", "2026-12-02 01:00:00", { deletedAt: new Date() }),
      incident("b1", "B", "2026-12-01 08:00:00", { incidentType: "Lift Assist", stillDistrict: "North", assignedUnits: "M1" }),
      incident("b2", "B", "2026-12-02 09:00:00", { incidentType: "Lift Assist" }),
    ],
    nerisDraft: [
      draft("a1", "A", {
        primary_incident_type: ILLNESS,
        resource_units_json: units({ unitId: "M1", clearTime: "2026-12-01T09:00" }, { unitId: "E1", clearTime: "2026-12-01T08:20" }),
        incident_time_clear: "2026-12-01T10:00:00",
      }),
      draft("N-a2", "A", { primary_incident_type: "medical: illness: sick_case", resource_units_json: units({ unitId: "M1", clearTime: "00:20" }) }),
      draft("a3", "A", {
        primary_incident_type: "FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE",
        resource_units_json: units(
          { unitId: "E1", clearTime: "2026-12-02T14:00" },
          { unitId: "T2", clearTime: "2026-12-02T18:00", isCanceledEnroute: true },
        ),
      }),
      draft("a4", "A", { incident_time_clear: "2026-12-03T07:29:00" }),
      draft("a5", "A", { resource_units_json: units({ unitId: "M1", clearTime: "2026-12-04T09:00" }) }),
      draft("a6", "A", { primary_incident_type: ILLNESS }, { reportRemoved: true }),
      draft("a7", "A", { primary_incident_type: ILLNESS }),
      // Department B rows that reuse department A's keys. None of these may reach department A.
      draft("a1", "B", { primary_incident_type: "FIRE||OUTSIDE_FIRE", resource_units_json: units({ unitId: "B9", clearTime: "2026-12-05T08:00" }) }),
      draft("a4", "B", { primary_incident_type: "HAZSIT||INVESTIGATION" }),
    ],
    emsReport: [
      chart("a1", "A", "4232001"),
      chart("a1", "A", "4232005"),
      chart("a2", "A", "4232001"),
      chart("a5", "A", ""),
      chart("a3", "A", "4232005", {}, { deletedAt: new Date() }),
      chart("a4", "B", "4232005"),
      chart("a2", "B", "4232009"),
    ],
    departmentDetails: [
      {
        tenantId: "A",
        payloadJson: {
          masterApparatusRecords: [{ unitId: "M1", commonName: "Medic 1" }, { unitId: "E1", commonName: "Engine 1" }],
          schedulerApparatusRecords: [{ apparatus: "Medic 1", station: "Station 1" }, { apparatus: "E1", station: "Station 2" }],
        },
      },
      { tenantId: "B", payloadJson: { schedulerApparatusRecords: [{ apparatus: "M1", station: "Station 9" }] } },
    ],
  };
}

const DECEMBER = { from: "2026-12-01", to: "2026-12-31" };

test("counts match the hand-counted department and never include the other department", async () => {
  const prisma = fakePrisma(twoDepartments());
  const counts = await incidentCounts(prisma, "A", DECEMBER);
  assert.equal(counts.total, 5);
  assert.deepEqual(counts.byType, [
    { type: "MEDICAL||ILLNESS||SICK_CASE", count: 2 },
    { type: "FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE", count: 1 },
    { type: "Lift Assist", count: 1 },
    { type: "No type entered", count: 1 },
  ]);
  assert.deepEqual(counts.byService, { ems: 3, fire: 1, unclassified: 1 });
  assert.deepEqual(counts.careLevels, { als: 1, bls: 1, other: 1, noChart: 2 });
  assert.equal(counts.averageCallMinutes, 60, "(60 + 30 + 120 + 30) / 4");
  assert.equal(counts.timedCalls, 4);
  assert.equal(counts.untimedCalls, 1);
  assert.equal(counts.undated, 1);

  assert.equal(prisma.queries.length, 4);
  for (const query of prisma.queries) assert.equal(query.where.tenantId, "A", `${query.name} must filter on tenantId`);

  const other = fakePrisma(twoDepartments());
  const otherCounts = await incidentCounts(other, "B", DECEMBER);
  assert.equal(otherCounts.total, 2);
  assert.deepEqual(otherCounts.byType, [{ type: "Lift Assist", count: 2 }]);
  assert.deepEqual(otherCounts.careLevels, { als: 0, bls: 0, other: 0, noChart: 2 });
  assert.equal(otherCounts.averageCallMinutes, null);
  for (const query of other.queries) assert.equal(query.where.tenantId, "B");

  await assert.rejects(() => incidentCounts(prisma, "", DECEMBER), /tenantId/);
});

test("each filter picks the right calls", async () => {
  const idsFor = async (filters) => (await loadCalls(fakePrisma(twoDepartments()), "A", filters)).calls.map((call) => call.id);
  assert.deepEqual(await idsFor({}), ["a1", "a2", "a3", "a4", "a5", "a6", "a7"], "no filters: every call that is not deleted");
  assert.deepEqual(await idsFor({ from: "2026-12-01", to: "2026-12-01" }), ["a1", "a2"], "both days are included");
  assert.deepEqual(await idsFor({ ...DECEMBER, hourFrom: "19:00", hourTo: "07:00" }), ["a2", "a4"], "overnight");
  assert.deepEqual(await idsFor({ ...DECEMBER, hourFrom: "08:00", hourTo: "12:00" }), ["a1", "a5"], "the end hour is left out");
  assert.deepEqual(await idsFor({ ...DECEMBER, incidentTypes: ["MEDICAL"] }), ["a1", "a2"]);
  assert.deepEqual(await idsFor({ ...DECEMBER, incidentTypes: ["lift assist"] }), ["a4"]);
  assert.deepEqual(await idsFor({ ...DECEMBER, service: "ems" }), ["a1", "a2", "a5"]);
  assert.deepEqual(await idsFor({ ...DECEMBER, service: "fire" }), ["a3"]);
  assert.deepEqual(await idsFor({ ...DECEMBER, districts: ["north"] }), ["a1", "a3"]);
  assert.deepEqual(await idsFor({ ...DECEMBER, apparatus: ["Medic 1"] }), ["a1", "a2", "a5"], "common name and unit ID are the same unit");
  assert.deepEqual(await idsFor({ ...DECEMBER, stations: ["Station 2"] }), ["a1", "a3", "a4"]);
  assert.deepEqual(await idsFor({ ...DECEMBER, stations: ["Station 9"] }), [], "the other department's stations are not used");
});

test("filters that cannot be read are refused", () => {
  assert.throws(() => readFilters({ from: "2026-02-30" }), /From must be a date/);
  assert.throws(() => readFilters({ from: "2026-12-02", to: "2026-12-01" }), /on or after/);
  assert.throws(() => readFilters({ hourFrom: "7 PM" }), /24-hour/);
  assert.throws(() => readFilters({ service: "police" }), /EMS, fire/);
  assert.equal(readFilters({ hourFrom: "0700" }).hourFrom, 420);
});
