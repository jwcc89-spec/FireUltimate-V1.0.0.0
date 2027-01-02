import assert from "node:assert/strict";
import test from "node:test";
import { renameInDepartmentPayload, renameInScheduleDay, renamePersonnelEverywhere } from "./personnelRename.mjs";

test("rename carries scheduler settings and Kelly rotation slots to the new name", () => {
  const payload = {
    schedulerPersonnelRecords: [
      { name: "Kenny Baier", shift: "A Shift", apparatusAssignment: "Engine 1", qualifications: ["EMT"] },
      { name: "Other Person", shift: "B Shift" },
    ],
    kellyAssignments: [{ personnel: "kenny baier", shiftType: "A Shift", rotationIndex: 0, slotIndex: 0 }],
    userFullNames: { kbaier: "Kenny Ber" },
  };
  const next = renameInDepartmentPayload(payload, "Kenny Baier", "Kenny Ber");
  assert.deepEqual(next.schedulerPersonnelRecords[0], {
    name: "Kenny Ber",
    shift: "A Shift",
    apparatusAssignment: "Engine 1",
    qualifications: ["EMT"],
  });
  assert.equal(next.schedulerPersonnelRecords[1].name, "Other Person");
  assert.equal(next.kellyAssignments[0].personnel, "Kenny Ber");
  assert.equal(renameInDepartmentPayload(payload, "Nobody", "Someone"), null);
});

test("rename replaces the name in saved schedule slots and segments", () => {
  const day = {
    assignments: { "Engine 1": ["Kenny Baier", "Other Person"], "Medic 2": [] },
    overtimeSplit: {},
    slotSegments: { "Engine 1::0": [{ id: "s1", personnelName: "Kenny Baier", startMinutes: 0, endMinutes: 720 }] },
  };
  const next = renameInScheduleDay(day, "Kenny Baier", "Kenny Ber");
  assert.deepEqual(next.assignments["Engine 1"], ["Kenny Ber", "Other Person"]);
  assert.equal(next.slotSegments["Engine 1::0"][0].personnelName, "Kenny Ber");
  assert.equal(renameInScheduleDay(day, "Nobody", "Someone"), null);
});

test("rename reaches split-shift pieces and both halves of an overtime pair", () => {
  const day = {
    assignments: { "Engine 1": ["Other Person||OT||Kenny Baier", "Kenny Baier Jr"] },
    slotSegments: { "Engine 1": [[{ personnelName: "Kenny Baier" }, { personnelName: "Other Person" }], [], [{ personnelName: "kenny baier" }]] },
  };
  const next = renameInScheduleDay(day, "Kenny Baier", "Kenny Ber");
  assert.deepEqual(next.assignments["Engine 1"], ["Other Person||OT||Kenny Ber", "Kenny Baier Jr"]);
  assert.deepEqual(
    next.slotSegments["Engine 1"].map((seat) => seat.map((piece) => piece.personnelName)),
    [["Kenny Ber", "Other Person"], [], ["Kenny Ber"]],
  );
});

test("renamePersonnelEverywhere stays in the tenant and never merges two accounts", async () => {
  const writes = [];
  const prisma = {
    departmentDetails: {
      findUnique: async ({ where }) => ({ tenantId: where.tenantId, payloadJson: { schedulerPersonnelRecords: [{ name: "Kenny Baier" }] } }),
      update: async (args) => writes.push(["details", args]),
    },
    qualificationOverrideRequest: {
      updateMany: async (args) => writes.push(["override", args]),
    },
    scheduleAssignments: {
      findMany: async ({ where }) => {
        assert.equal(where.tenantId, "t1");
        return [
          { id: "d1", assignmentsJson: { assignments: { E1: ["Kenny Baier"] } } },
          { id: "d2", assignmentsJson: { assignments: { E1: ["Someone Else"] } } },
        ];
      },
      update: async (args) => writes.push(["day", args]),
    },
  };
  assert.equal(await renamePersonnelEverywhere(prisma, "t1", "Kenny Baier", "Kenny Ber", ["Other Person"]), 1);
  assert.deepEqual(writes.map(([kind, args]) => [kind, args.where]), [
    ["details", { tenantId: "t1" }],
    ["override", { tenantId: "t1", personName: { equals: "Kenny Baier", mode: "insensitive" } }],
    ["day", { id: "d1" }],
  ]);

  writes.length = 0;
  assert.equal(await renamePersonnelEverywhere(prisma, "t1", "Kenny Baier", "Other Person", ["Other Person"]), 0);
  assert.equal(writes.length, 0);
});
