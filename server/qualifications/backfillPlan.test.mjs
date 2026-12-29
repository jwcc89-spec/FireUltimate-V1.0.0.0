import assert from "node:assert/strict";
import test from "node:test";
import { assignPeopleToSeats } from "../trades/eligibility.mjs";
import { buildBackfillPlan, compareSeatRules, summarizePlan } from "./backfillPlan.mjs";

const payload = {
  personnelQualifications: ["Captain", "Lieutenant", "Engineer", "Firefighter", "Captain"],
  personnelQualificationColors: { Captain: "#ff0000" },
  userFullNames: { jsmith: "John Smith", adoe: "Amy Doe" },
  schedulerPersonnelRecords: [
    { name: "John Smith", qualifications: ["Captain", "Engineer"] },
    { name: "amy  doe", qualifications: ["Firefighter", "Old Badge"] },
    { name: "Pat Nobody", qualifications: ["Engineer"] },
    { name: "Lee Kim", qualifications: ["Lieutenant"] },
  ],
  schedulerApparatusRecords: [
    { apparatus: "Engine 4", minimumPersonnel: 3, personnelRequirements: ["Lieutenant", "Engineer", ""] },
    { apparatus: "Medic 1", minimumPersonnel: 1, personnelRequirements: ["Paramedic"] },
  ],
  personnelQualificationOverrides: { Lieutenant: { enabled: true, lowerQualification: "Firefighter" } },
  kellyAssignments: [{ personnel: "John Smith" }, { personnel: "Ghost Person" }],
};
const users = [
  { id: "u1", username: "jsmith" },
  { id: "u2", username: "adoe" },
  { id: "u3", username: "lkim" },
];
const details = [{ userId: "u3", firstName: "Lee", lastName: "Kim" }];

test("qualification list keeps order and colors and drops repeats", () => {
  const plan = buildBackfillPlan({ payload, users, details });
  assert.deepEqual(plan.qualifications, [
    { name: "Captain", color: "#ff0000", sortOrder: 0 },
    { name: "Lieutenant", color: "", sortOrder: 1 },
    { name: "Engineer", color: "", sortOrder: 2 },
    { name: "Firefighter", color: "", sortOrder: 3 },
  ]);
});

test("people match accounts by full name, username, or Personnel details; others are listed, never dropped", () => {
  const plan = buildBackfillPlan({ payload, users, details });
  const byName = Object.fromEntries(plan.people.map((person) => [person.name, person]));
  assert.equal(byName["John Smith"].userId, "u1");
  assert.equal(byName["amy  doe"].userId, "u2");
  assert.equal(byName["Lee Kim"].userId, "u3");
  assert.equal(byName["Pat Nobody"].status, "unmatched");
  assert.deepEqual(byName["amy  doe"].notOnList, ["Old Badge"]);
  const summary = summarizePlan(plan);
  assert.deepEqual(summary.peopleUnmatched, ["Pat Nobody (unmatched)"]);
  assert.deepEqual(summary.qualificationsNotOnList, ["Old Badge"]);
  assert.deepEqual(summary.kellyUnmatched, ["Ghost Person"]);
  assert.deepEqual(summary.seatsNotOnList, ["Medic 1 seat 1 (Paramedic)"]);
});

test("a name shared by two accounts is ambiguous, not guessed", () => {
  const plan = buildBackfillPlan({
    payload: { schedulerPersonnelRecords: [{ name: "Sam Lee", qualifications: [] }], userFullNames: { a: "Sam Lee", b: "Sam Lee" } },
    users: [{ id: "x", username: "a" }, { id: "y", username: "b" }],
  });
  assert.equal(plan.people[0].status, "ambiguous");
});

test("each seat's new list accepts exactly the people today's ranking accepts", () => {
  const plan = buildBackfillPlan({ payload, users, details });
  const engine = plan.seats.find((unit) => unit.apparatus === "Engine 4").seats;
  assert.deepEqual(engine[0].accepts, ["Captain", "Lieutenant"]);
  assert.deepEqual(engine[1].accepts, ["Captain", "Lieutenant", "Engineer"]);
  assert.equal(engine[2].rule, "anyone");

  const rankMap = new Map(plan.qualifications.map((entry) => [entry.name, entry.sortOrder]));
  const personnel = payload.schedulerPersonnelRecords;
  for (const person of personnel) {
    for (const [slotIndex, seat] of engine.entries()) {
      const oldRank = seat.rule === "anyone" ? null : rankMap.get(seat.required);
      const oldOk = assignPeopleToSeats([person.name], [{ slotIndex, rank: oldRank }], personnel, rankMap) !== null;
      const newOk = seat.rule === "anyone" || person.qualifications.some((entry) => seat.accepts.includes(entry));
      assert.equal(newOk, oldOk, `${person.name} on Engine 4 seat ${slotIndex + 1}`);
    }
  }
});

test("names on saved schedule days include split-shift pieces and OT pairs", () => {
  const plan = buildBackfillPlan({
    payload,
    users,
    details,
    scheduleDays: [
      {
        assignmentsJson: {
          assignments: { e4: ["John Smith||OT||Lee Kim", ""] },
          slotSegments: { e4: [[{ personnelName: "Amy Doe" }, { personnelName: "Ghost Person" }]] },
        },
      },
    ],
  });
  assert.deepEqual(plan.scheduleNames.map((entry) => entry.name).sort(), ["Amy Doe", "Ghost Person", "John Smith", "Lee Kim"]);
  assert.deepEqual(summarizePlan(plan).scheduleNamesUnmatched, ["Ghost Person"]);
});

test("the rule comparison passes on a full copy and names the person and seat when a row is missing", () => {
  const matched = { ...payload, schedulerPersonnelRecords: payload.schedulerPersonnelRecords.filter((entry) => entry.name !== "Pat Nobody") };
  const plan = buildBackfillPlan({ payload: matched, users, details });
  const qualificationIds = new Map(plan.qualifications.map((entry) => [entry.name, `id-${entry.name}`]));
  const heldByUser = new Map(plan.people.map((person) => [person.userId, new Set(person.qualifications.map((name) => `id-${name}`))]));
  const good = compareSeatRules({ payload: matched, plan, qualificationIds, heldByUser });
  assert.equal(good.checked, 12);
  assert.deepEqual(good.differences, []);

  heldByUser.delete("u3");
  const bad = compareSeatRules({ payload: matched, plan, qualificationIds, heldByUser });
  assert.ok(bad.differences.includes("Lee Kim on Engine 4 seat 1: old yes, new no"));
});
