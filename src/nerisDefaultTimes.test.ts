import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultNerisFormValues, repairFallbackCallTimes } from "./nerisMetadata";

test("CAD 'YYYY-MM-DD HH:MM:SS' received time seeds onset and call times", () => {
  const values = createDefaultNerisFormValues({
    callNumber: "26-00007573",
    receivedAt: "2026-12-13 11:03:30",
  });
  assert.equal(values.incident_onset_date, "2026-12-13");
  assert.equal(values.incident_onset_time, "11:03:30");
  assert.equal(values.incident_time_call_create, "2026-12-13T11:03:30");
  assert.equal(values.incident_time_call_answered, "2026-12-13T11:03:30");
  assert.equal(values.incident_time_call_arrival, "2026-12-13T11:03:30");
});

test("no received time leaves call times blank instead of a made-up time", () => {
  const values = createDefaultNerisFormValues({ callNumber: "26-1", receivedAt: "" });
  assert.equal(values.incident_time_call_create, "");
  assert.equal(values.incident_time_call_answered, "");
  assert.equal(values.incident_time_call_arrival, "");
});

test("drafts seeded with the old 15:30:13 fallback take the CAD time", () => {
  const defaults = createDefaultNerisFormValues({
    callNumber: "26-00007573",
    receivedAt: "2026-12-13 11:03:30",
  });
  const stale = {
    ...defaults,
    incident_onset_date: "2026-12-14",
    incident_onset_time: "00:00:00",
    incident_time_call_create: "2026-12-14T15:30:13",
    incident_time_call_answered: "2026-12-14T15:30:13",
    incident_time_call_arrival: "2026-12-14T11:05:00",
  };
  const repaired = repairFallbackCallTimes(stale, defaults);
  assert.equal(repaired.incident_time_call_create, "2026-12-13T11:03:30");
  assert.equal(repaired.incident_time_call_answered, "2026-12-13T11:03:30");
  assert.equal(repaired.incident_time_call_arrival, "2026-12-14T11:05:00");
  assert.equal(repaired.incident_onset_date, "2026-12-13");
  assert.equal(repaired.incident_onset_time, "11:03:30");
});

test("repair leaves real times alone and does nothing without a CAD time", () => {
  const defaults = createDefaultNerisFormValues({ callNumber: "26-1", receivedAt: "" });
  const draft = { ...defaults, incident_time_call_create: "2026-12-14T15:30:13" };
  assert.equal(repairFallbackCallTimes(draft, defaults), draft);
});
