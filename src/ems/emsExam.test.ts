import assert from "node:assert/strict";
import test from "node:test";
import { ASSESSMENT_GROUP, migrateFlatRows } from "./emsForm";
import { timelineOf } from "./emsClinical";
import { EXAM_AREAS, areaState, assessmentSummary, entryIsFilled, newAssessment, normalCode, ongoingAssessment, quickAxPatch, regionEntries, regionText, setRegionEntries } from "./emsExam";
import type { EmsPayload } from "../api/ems";

const area = (id: string) => EXAM_AREAS.find((entry) => entry.id === id)!;

test("Quick Ax: No Abnormalities fills every row of the area with its normal answer", () => {
  const skin = quickAxPatch(area("skin"), "normal");
  assert.deepEqual(skin, { "eExam.04": ["3504021"] });
  const chest = { ...newAssessment("2026-12-14T10:00:00"), ...quickAxPatch(area("chest"), "normal") } as EmsPayload;
  assert.equal(areaState(chest, area("chest")), "normal");
  assert.equal(regionText(chest, area("chest").regions[2]), "Bilateral: Normal");
  const limbs = { ...newAssessment("2026-12-14T10:00:00"), ...quickAxPatch(area("extremities"), "normal") } as EmsPayload;
  assert.equal((limbs["eExam.ExtremityGroup"] as unknown[]).length, 4, "Left/Right Arm and Left/Right Leg");
  assert.equal(normalCode("eExam.19"), "3519007", "Mental Status uses Normal Baseline");
});

test("Quick Ax: Not Assessed clears the area and untouched areas read Not Assessed", () => {
  const row = { ...newAssessment("2026-12-14T10:00:00"), ...quickAxPatch(area("skin"), "normal") } as EmsPayload;
  assert.equal(areaState(row, area("skin")), "normal");
  const cleared = { ...row, ...quickAxPatch(area("skin"), "notAssessed") } as EmsPayload;
  assert.equal(areaState(cleared, area("skin")), "notAssessed");
  assert.equal(areaState(row, area("neuro")), "notAssessed");
  assert.equal(regionText(row, area("neuro").regions[0]), "Not Assessed");
});

test("Add Ongoing Assessment copies findings (not the id or the time)", () => {
  const first = { ...newAssessment("2026-12-14T10:00:00"), ...quickAxPatch(area("heent"), "normal") } as EmsPayload;
  const next = ongoingAssessment(first as never, "2026-12-14T10:30:00");
  assert.notEqual(next.id, first.id);
  assert.equal(next["eExam.03"], "2026-12-14T10:30:00");
  assert.deepEqual(next["eExam.05"], first["eExam.05"]);
  assert.match(assessmentSummary(next as EmsPayload), /Eyes: Bilateral: PERRL/);
});

test("old flat exam values move into the first assessment", () => {
  const moved = migrateFlatRows({ "eExam.03": "2026-12-14T10:00:00", "eExam.04": ["3504021"], "eExam.23": ["3523005"], "eExam.22": "3522001", "custom.examNotAssessed": ["eExam.05"] });
  const rows = moved[ASSESSMENT_GROUP] as Record<string, unknown>[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0]["eExam.03"], "2026-12-14T10:00:00");
  assert.deepEqual(rows[0]["eExam.LungGroup"], [{ "eExam.22": "3522001", "eExam.23": ["3523005"] }]);
  assert.equal(moved["eExam.04"], undefined);
  assert.equal(moved["custom.examNotAssessed"], undefined);
  assert.equal(migrateFlatRows(moved), moved);
});

test("each assessment shows on the timeline at its time", () => {
  const events = timelineOf({
    "eTimes.06": "2026-12-14T09:50:00",
    [ASSESSMENT_GROUP]: [{ ...newAssessment("2026-12-14T10:00:00"), ...quickAxPatch(area("skin"), "normal") }] as never,
  });
  assert.deepEqual(events.map((event) => `${event.time.slice(11, 16)}:${event.kind}`), ["09:50:Time", "10:00:Assessment"]);
  assert.match(events[1].text, /^Assessment 1: Skin: Normal$/);
});

test("Add Location drafts stay visible until a location or finding is picked", () => {
  const region = EXAM_AREAS.find((area) => area.id === "abdomen")!.regions[0];
  const draft = { id: "d1", location: "", findings: [] as string[] };
  const row = { id: "a1", "eExam.03": "2026-12-14T10:00:00", ...setRegionEntries(region, [draft]) } as EmsPayload;
  assert.equal(regionEntries(row, region).length, 1);
  assert.equal(entryIsFilled(regionEntries(row, region)[0]), false);
  assert.equal(areaState(row, EXAM_AREAS.find((area) => area.id === "abdomen")!), "notAssessed");
  const withLoc = { ...row, ...setRegionEntries(region, [{ id: "d1", location: "3510001", findings: [] }]) } as EmsPayload;
  assert.equal(entryIsFilled(regionEntries(withLoc, region)[0]), true);
});
