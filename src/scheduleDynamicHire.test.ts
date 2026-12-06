import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ScheduleSegment } from "./scheduleStorage";
import { mergeDynamicHireSegments } from "./scheduleUtils";

const SHIFT_START = 7 * 60;
const SHIFT_END = 31 * 60; // 07:00 next day in day-minutes

function segment(partial: Partial<ScheduleSegment> & Pick<ScheduleSegment, "id">): ScheduleSegment {
  return {
    assigneeType: "personnel",
    personnelName: "",
    startMinutes: SHIFT_START,
    endMinutes: SHIFT_END,
    source: "manual",
    overtime: false,
    ...partial,
  };
}

describe("mergeDynamicHireSegments", () => {
  it("keeps two empty OT segments so the calendar can show HIRE / HIRE", () => {
    const mid = SHIFT_START + Math.floor((SHIFT_END - SHIFT_START) / 2);
    const stored: ScheduleSegment[] = [
      segment({
        id: "ot-a",
        personnelName: "",
        startMinutes: SHIFT_START,
        endMinutes: mid,
        overtime: true,
      }),
      segment({
        id: "ot-b",
        personnelName: "",
        startMinutes: mid,
        endMinutes: SHIFT_END,
        overtime: true,
      }),
    ];

    const merged = mergeDynamicHireSegments(stored, SHIFT_START, SHIFT_END);
    assert.equal(merged.length, 2);
    assert.equal(merged[0]?.overtime, true);
    assert.equal(merged[1]?.overtime, true);
    assert.equal(String(merged[0]?.personnelName ?? "").trim(), "");
    assert.equal(String(merged[1]?.personnelName ?? "").trim(), "");
  });

  it("does not collapse empty OT splits into one non-OT OPEN window", () => {
    const mid = SHIFT_START + 12 * 60;
    const stored: ScheduleSegment[] = [
      segment({
        id: "ot-a",
        startMinutes: SHIFT_START,
        endMinutes: mid,
        overtime: true,
      }),
      segment({
        id: "ot-b",
        startMinutes: mid,
        endMinutes: SHIFT_END,
        overtime: true,
      }),
    ];

    const merged = mergeDynamicHireSegments(stored, SHIFT_START, SHIFT_END);
    assert.notEqual(merged.length, 1);
    assert.ok(merged.every((entry) => entry.overtime === true));
  });

  it("preserves OT on an empty gap between two real people", () => {
    const firstEnd = SHIFT_START + 6 * 60;
    const secondStart = SHIFT_START + 12 * 60;
    const stored: ScheduleSegment[] = [
      segment({
        id: "person-a",
        personnelName: "Alex Adams",
        startMinutes: SHIFT_START,
        endMinutes: firstEnd,
      }),
      segment({
        id: "gap-ot",
        personnelName: "",
        startMinutes: firstEnd,
        endMinutes: secondStart,
        overtime: true,
      }),
      segment({
        id: "person-b",
        personnelName: "Blake Baker",
        startMinutes: secondStart,
        endMinutes: SHIFT_END,
      }),
    ];

    const merged = mergeDynamicHireSegments(stored, SHIFT_START, SHIFT_END);
    const gap = merged.find((entry) => !String(entry.personnelName).trim());
    assert.ok(gap);
    assert.equal(gap?.overtime, true);
    assert.equal(gap?.startMinutes, firstEnd);
    assert.equal(gap?.endMinutes, secondStart);
  });

  it("still collapses one person covering the whole shift to a single seat", () => {
    const mid = SHIFT_START + 12 * 60;
    const stored: ScheduleSegment[] = [
      segment({
        id: "a",
        personnelName: "Alex Adams",
        startMinutes: SHIFT_START,
        endMinutes: mid,
      }),
      segment({
        id: "b",
        personnelName: "Alex Adams",
        startMinutes: mid,
        endMinutes: SHIFT_END,
      }),
    ];

    const merged = mergeDynamicHireSegments(stored, SHIFT_START, SHIFT_END);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]?.personnelName, "Alex Adams");
    assert.equal(merged[0]?.overtime, false);
  });
});
