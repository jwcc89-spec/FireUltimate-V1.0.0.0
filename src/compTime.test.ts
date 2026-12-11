import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addCompTime,
  addVacation,
  compTimeInterval,
  compTimeOpenGaps,
  compTimeSegmentForName,
  removeCompTime,
  removeVacation,
  vacationNames,
  type DayParts,
} from "./compTime";

const WINDOW_START = 7 * 60;
const WINDOW_END = 31 * 60;

function emptyDay(): DayParts {
  return { assignments: {}, overtimeSplit: {}, slotSegments: {} };
}

describe("compTimeInterval", () => {
  it("keeps same-day hours on the shift clock", () => {
    assert.deepEqual(compTimeInterval("07:00", "19:00", WINDOW_START, WINDOW_END), { start: 420, end: 1140 });
  });

  it("runs an end at or before the start into the next day", () => {
    assert.deepEqual(compTimeInterval("19:00", "07:00", WINDOW_START, WINDOW_END), { start: 1140, end: 1860 });
  });

  it("moves early-morning hours to the next morning of a 07:00 shift", () => {
    assert.deepEqual(compTimeInterval("02:00", "05:00", WINDOW_START, WINDOW_END), { start: 1560, end: 1740 });
  });

  it("rejects bad times and hours outside the shift", () => {
    assert.equal(compTimeInterval("7:00", "19:00", WINDOW_START, WINDOW_END), null);
    assert.equal(compTimeInterval("07:00", "25:00", WINDOW_START, WINDOW_END), null);
    assert.equal(compTimeInterval("08:00", "12:00", 19 * 60, 31 * 60), null);
  });
});

describe("comp time", () => {
  const effectiveSeats = { E1: ["Brian Porter", "Jeremy Wichtner", ""] };
  const args = {
    personName: "Jeremy Wichtner",
    start: 420,
    end: 1140,
    windowStart: WINDOW_START,
    windowEnd: WINDOW_END,
    seats: [{ unitId: "E1", slotIndex: 1 }],
    effectiveSeats,
    id: "ct-1",
  };

  it("puts the person on the Kelly row and opens the CT hours on their seat", () => {
    const result = addCompTime(emptyDay(), args);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.day.assignments["support-kelly-day"], ["Jeremy Wichtner"]);
    const ct = compTimeSegmentForName(result.day.slotSegments, "Jeremy Wichtner");
    assert.equal(ct?.startMinutes, 420);
    assert.equal(ct?.endMinutes, 1140);
    assert.equal(ct?.source, "comp_time");
    assert.deepEqual(result.day.assignments.E1, ["Brian Porter", "Jeremy Wichtner", ""]);
    const seat = result.day.slotSegments.E1![1]!;
    assert.equal(seat.length, 1);
    assert.equal(seat[0]!.personnelName, "Jeremy Wichtner");
    assert.equal(seat[0]!.startMinutes, 1140);
    assert.equal(seat[0]!.endMinutes, 1860);
    assert.equal(result.day.overtimeSplit.E1![1], true);
  });

  it("leaves the seat open for a full-shift CT", () => {
    const result = addCompTime(emptyDay(), { ...args, start: 420, end: 1860 });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.day.assignments.E1![1], "");
    assert.deepEqual(result.day.slotSegments.E1![1], []);
  });

  it("works when the person has no apparatus seat", () => {
    const result = addCompTime(emptyDay(), { ...args, seats: [] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.day.assignments.E1, undefined);
  });

  it("refuses a second CT for the same person", () => {
    const first = addCompTime(emptyDay(), args);
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(addCompTime(first.day, args).ok, false);
  });

  it("puts the seat back when CT is removed", () => {
    const added = addCompTime(emptyDay(), args);
    assert.equal(added.ok, true);
    if (!added.ok) return;
    const removed = removeCompTime(added.day, {
      personName: "Jeremy Wichtner",
      windowStart: WINDOW_START,
      windowEnd: WINDOW_END,
    });
    assert.equal(removed.ok, true);
    if (!removed.ok) return;
    assert.equal(removed.day.assignments["support-kelly-day"]![0], "");
    assert.equal(compTimeSegmentForName(removed.day.slotSegments, "Jeremy Wichtner"), undefined);
    assert.equal(removed.day.assignments.E1![1], "Jeremy Wichtner");
    assert.deepEqual(removed.day.slotSegments.E1![1], []);
    assert.equal(removed.day.overtimeSplit.E1![1], false);
  });

  it("puts the seat back after a full-shift CT is removed", () => {
    const added = addCompTime(emptyDay(), { ...args, start: 420, end: 1860 });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    const removed = removeCompTime(added.day, {
      personName: "Jeremy Wichtner",
      windowStart: WINDOW_START,
      windowEnd: WINDOW_END,
    });
    assert.equal(removed.ok, true);
    if (!removed.ok) return;
    assert.equal(removed.day.assignments.E1![1], "Jeremy Wichtner");
  });

  it("does not change the input day", () => {
    const day = emptyDay();
    addCompTime(day, args);
    assert.deepEqual(day, emptyDay());
  });

  it("lets a second person take the open remainder of the same Kelly slot", () => {
    const first = addCompTime(emptyDay(), args);
    assert.equal(first.ok, true);
    if (!first.ok) return;
    const kellyPieces = first.day.slotSegments["support-kelly-day"]![0]!;
    assert.deepEqual(compTimeOpenGaps(kellyPieces, WINDOW_START, WINDOW_END), [{ start: 1140, end: 1860 }]);
    const second = addCompTime(first.day, {
      ...args,
      personName: "Brian Porter",
      start: 1140,
      end: 1860,
      seats: [{ unitId: "E1", slotIndex: 0 }],
      id: "ct-2",
      slotIndex: 0,
    });
    assert.equal(second.ok, true);
    if (!second.ok) return;
    assert.equal(second.day.assignments["support-kelly-day"]![0], "Jeremy Wichtner||OT||Brian Porter");
    assert.deepEqual(compTimeOpenGaps(second.day.slotSegments["support-kelly-day"]![0]!, WINDOW_START, WINDOW_END), []);
    const removed = removeCompTime(second.day, {
      personName: "Jeremy Wichtner",
      windowStart: WINDOW_START,
      windowEnd: WINDOW_END,
    });
    assert.equal(removed.ok, true);
    if (!removed.ok) return;
    assert.equal(removed.day.assignments["support-kelly-day"]![0], "Brian Porter");
  });

  it("refuses overlapping hours or a full Kelly day in the chosen slot", () => {
    const first = addCompTime(emptyDay(), args);
    assert.equal(first.ok, true);
    if (!first.ok) return;
    const overlap = addCompTime(first.day, { ...args, personName: "Brian Porter", seats: [], start: 1000, end: 1300, slotIndex: 0 });
    assert.equal(overlap.ok, false);
    const day = emptyDay();
    day.assignments["support-kelly-day"] = ["Ritter"];
    const full = addCompTime(day, { ...args, start: 1140, end: 1860, slotIndex: 0 });
    assert.equal(full.ok, false);
  });
});

describe("vacation", () => {
  it("adds the person to Vacation and takes them off their seat", () => {
    const result = addVacation(emptyDay(), {
      personName: "Jeremy Wichtner",
      effectiveSeats: { E1: ["Brian Porter", "Jeremy Wichtner"], "support-kelly-day": [] },
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(vacationNames(result.day), ["Jeremy Wichtner"]);
    assert.deepEqual(result.day.assignments.E1, ["Brian Porter", ""]);
    assert.equal(result.day.assignments["support-kelly-day"], undefined);
  });

  it("clears the person from split seat pieces", () => {
    const day = emptyDay();
    day.assignments.E1 = ["Jeremy Wichtner"];
    day.overtimeSplit.E1 = [true];
    day.slotSegments.E1 = [
      [
        {
          id: "a",
          assigneeType: "personnel",
          personnelName: "Jeremy Wichtner",
          startMinutes: 420,
          endMinutes: 1140,
          source: "manual",
        },
      ],
    ];
    const result = addVacation(day, { personName: "Jeremy Wichtner", effectiveSeats: { E1: ["Jeremy Wichtner"] } });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.day.slotSegments.E1![0], []);
    assert.equal(result.day.overtimeSplit.E1![0], false);
  });

  it("removes a Vacation pick and refuses duplicates", () => {
    const added = addVacation(emptyDay(), { personName: "Ritter", effectiveSeats: {} });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(addVacation(added.day, { personName: "ritter", effectiveSeats: {} }).ok, false);
    const removed = removeVacation(added.day, "Ritter");
    assert.equal(removed.ok, true);
    if (!removed.ok) return;
    assert.deepEqual(vacationNames(removed.day), []);
    assert.equal(removeVacation(removed.day, "Ritter").ok, false);
  });
});
