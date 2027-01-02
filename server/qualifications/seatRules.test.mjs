import assert from "node:assert/strict";
import test from "node:test";
import { applyQualificationTables, payloadForStorage, stampDayUserIds, userIdsByName } from "./effective.mjs";
import { assignPeopleToSeats, personMeetsSeat } from "./seatRules.mjs";

const users = [
  { id: "u1", username: "jsmith" },
  { id: "u2", username: "adoe" },
];
const details = [
  { userId: "u1", firstName: "John", lastName: "Smith", emsLicenseExpiresOn: new Date("2026-12-31T00:00:00Z") },
  { userId: "u2", firstName: "Amy", lastName: "Doe", emsLicenseExpiresOn: null },
];
const qualifications = [
  { id: "q-medic", name: "Paramedic", color: "red", sortOrder: 0, active: true },
  { id: "q-test", name: "Test Seat", color: "", sortOrder: 1, active: true },
  { id: "q-old", name: "Old Badge", color: "", sortOrder: 2, active: false },
];
const holdings = [
  { userId: "u1", qualificationId: "q-medic", issuedOn: null, expiresOn: null },
  { userId: "u1", qualificationId: "q-test", issuedOn: null, expiresOn: new Date("2027-01-02T00:00:00Z") },
  { userId: "u2", qualificationId: "q-old", issuedOn: null, expiresOn: null },
];
const payload = {
  personnelQualifications: ["Paramedic", "Old Badge"],
  schedulerPersonnelRecords: [{ name: "John Smith", qualifications: ["Paramedic"] }, { name: "Amy Doe", qualifications: ["Old Badge"] }],
  schedulerApparatusRecords: [
    { apparatus: "Medic 1", minimumPersonnel: 2, personnelRequirements: ["Paramedic", ""], seatQualificationIds: [["q-test"], []] },
  ],
};
const tables = { qualifications, holdings, users, details };

test("the schedule reads people, dates and seat lists from the tables", () => {
  const view = applyQualificationTables(payload, tables);
  const [john, amy] = view.schedulerPersonnelRecords;
  assert.equal(john.userId, "u1");
  assert.deepEqual(john.qualifications, ["Paramedic", "Test Seat"]);
  assert.deepEqual(john.qualificationExpires, { Paramedic: "2026-12-31", "Test Seat": "2027-01-02" });
  assert.deepEqual(amy.qualifications, []);
  assert.deepEqual(view.schedulerApparatusRecords[0].seatAccepts, [["Test Seat"], null]);
  assert.deepEqual(view.personnelQualifications, ["Paramedic", "Test Seat"]);
});

test("a department with no rows keeps its saved payload", () => {
  assert.equal(applyQualificationTables(payload, { ...tables, qualifications: [] }), payload);
});

test("a qualification counts through its expiry date and stops the next day", () => {
  const [john] = applyQualificationTables(payload, tables).schedulerPersonnelRecords;
  assert.equal(personMeetsSeat(john, ["Test Seat"], "2027-01-02"), true);
  assert.equal(personMeetsSeat(john, ["Test Seat"], "2027-01-03"), false);
  assert.equal(personMeetsSeat(john, ["Paramedic"], "2027-01-01"), false);
  assert.equal(personMeetsSeat(john, ["Paramedic", "Test Seat"], "2027-01-01"), true);
  assert.equal(personMeetsSeat(undefined, null, "2027-01-01"), true);
});

test("the strict seat is filled first and an empty accepts list takes nobody", () => {
  const personnel = [
    { name: "A", qualifications: ["Captain", "Engineer"] },
    { name: "B", qualifications: ["Captain"] },
  ];
  const order = ["Captain", "Engineer"];
  const seats = [
    { slotIndex: 0, accepts: ["Captain"] },
    { slotIndex: 1, accepts: ["Engineer"] },
  ];
  assert.deepEqual([...assignPeopleToSeats(["A", "B"], seats, personnel, order, "2027-01-01")].sort(), [[0, "B"], [1, "A"]]);
  assert.equal(assignPeopleToSeats(["A"], [{ slotIndex: 0, accepts: [] }], personnel, order, "2027-01-01"), null);
});

test("saving Department Details keeps the old lists and drops the derived fields", () => {
  const sent = applyQualificationTables(payload, tables);
  sent.kellyAssignments = [{ personnel: "John Smith" }];
  const stored = payloadForStorage(sent, payload, tables);
  assert.deepEqual(stored.personnelQualifications, ["Paramedic", "Old Badge"]);
  assert.equal(stored.qualificationList, undefined);
  assert.deepEqual(stored.schedulerPersonnelRecords[0], { name: "John Smith", userId: "u1", qualifications: ["Paramedic"] });
  assert.equal(stored.schedulerApparatusRecords[0].seatAccepts, undefined);
  assert.deepEqual(stored.schedulerApparatusRecords[0].seatQualificationIds, [["q-test"], []]);
  assert.deepEqual(stored.kellyAssignments, [{ personnel: "John Smith", userId: "u1" }]);
});

test("saved days carry the account beside each name, including OT pairs and timed pieces", () => {
  const index = userIdsByName({}, users, details);
  const day = stampDayUserIds(
    {
      assignments: { m1: ["John Smith||OT||Amy Doe", "HIRE"] },
      slotSegments: { m1: [[{ personnelName: "Amy Doe" }, { personnelName: "HIRE" }]] },
    },
    index,
  );
  assert.deepEqual(day.assignmentUserIds, { m1: ["u1||OT||u2", ""] });
  assert.deepEqual(day.slotSegments.m1[0], [{ personnelName: "Amy Doe", userId: "u2" }, { personnelName: "HIRE" }]);
});
