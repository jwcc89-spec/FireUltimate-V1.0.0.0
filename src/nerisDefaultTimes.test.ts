import assert from "node:assert/strict";
import test from "node:test";
import { nerisRequiredWhenMet, nerisWorkflowRequiredFieldIds } from "./api/nerisFieldLayout";
import { formatNerisValueForNarrative } from "./narrativeBuilder";
import {
  createDefaultNerisFormValues,
  currentNerisValue,
  getNerisValueOptions,
  repairFallbackCallTimes,
  validateNerisSection,
} from "./nerisMetadata";
import { nerisDropdownDisplayLabel } from "./nerisGroupedOptionUtils";
import { portalPanelStyle } from "./nerisPanelPosition";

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

test("the old DETATCHED spelling still maps, validates and displays; only DETACHED is offered", () => {
  const offered = getNerisValueOptions("location_use").map((option) => option.value);
  assert.ok(!offered.some((value) => value.includes("DETATCHED")));
  for (const leaf of ["GARAGE", "SINGLE_FAMILY_DWELLING"]) {
    const saved = `RESIDENTIAL||DETATCHED_${leaf}`;
    const current = `RESIDENTIAL||DETACHED_${leaf}`;
    assert.equal(currentNerisValue(saved), current);
    assert.ok(offered.includes(current));
    const values = { ...createDefaultNerisFormValues({ callNumber: "26-1", receivedAt: "" }), location_use_primary: saved };
    assert.equal(validateNerisSection("location", values).errors.location_use_primary, undefined);
    assert.equal(values.location_use_primary, saved);
    assert.match(formatNerisValueForNarrative("location_use_primary", saved), /^Detached /);
    assert.ok(nerisRequiredWhenMet({ key: "location_use_primary", values: [saved] }, () => [current]));
    assert.ok(nerisRequiredWhenMet({ key: "location_use_primary", values: [current] }, () => [saved]));
  }
});

test("a workflow requires every listed field only when its answer matches", () => {
  const workflows = [
    {
      id: "wf-alarm",
      name: "Automatic alarm",
      when: { key: "dispatch_automatic_alarm", values: ["YES"] },
      fields: ["person_owner_person_first_name", "person_owner_person_phone"],
    },
  ];
  const yes = (key: string) => (key === "dispatch_automatic_alarm" ? ["YES"] : []);
  const no = (key: string) => (key === "dispatch_automatic_alarm" ? ["NO"] : []);
  assert.deepEqual(nerisWorkflowRequiredFieldIds(workflows, yes), [
    "person_owner_person_first_name",
    "person_owner_person_phone",
  ]);
  assert.deepEqual(nerisWorkflowRequiredFieldIds(workflows, no), []);
  assert.deepEqual(
    nerisWorkflowRequiredFieldIds(workflows, yes, new Set(["person_owner_person_phone"])),
    ["person_owner_person_first_name"],
  );
});

test("a closed dropdown shows the chosen name, and Other shows its group", () => {
  assert.equal(nerisDropdownDisplayLabel("ROADWAY_ACCESS||STREET", "Roadway Access / Street"), "Street");
  assert.equal(
    nerisDropdownDisplayLabel(
      "COMMAND_AND_CONTROL||ESTABLISH_INCIDENT_COMMAND",
      "Command And Control / Establish Incident Command",
    ),
    "Establish Incident Command",
  );
  assert.equal(
    nerisDropdownDisplayLabel("FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE", "Fire / Structure Fire / Room And Contents Fire"),
    "Room And Contents Fire",
  );
  assert.equal(nerisDropdownDisplayLabel("INVESTIGATION||OTHER", "Investigation / Other"), "Investigation");
  assert.equal(nerisDropdownDisplayLabel("CONSUMER_PRODUCTS||OTHER", "Consumer Products / Other"), "Consumer Products");
  assert.equal(nerisDropdownDisplayLabel("IL", "Illinois"), "Illinois");
  assert.equal(
    getNerisValueOptions("location_use").find((option) => option.value === "ROADWAY_ACCESS||STREET")?.value,
    "ROADWAY_ACCESS||STREET",
  );
});

test("a dropdown panel always fits inside the window", () => {
  for (const height of [320, 600, 768, 1080]) {
    for (let top = 0; top < height; top += 20) {
      const viewport = { width: 1024, height };
      const style = portalPanelStyle({ top, bottom: top + 36, left: 900, width: 200 }, 280, viewport);
      const panel = Number.parseFloat(String(style.maxHeight));
      const panelTop = style.top === "auto" ? height - Number(style.bottom) - panel : Number(style.top);
      assert.ok(panel >= 200, `room to scroll at ${height}/${top}`);
      assert.ok(panelTop >= 0 && panelTop + panel <= height, `inside the window at ${height}/${top}`);
      assert.ok(Number(style.left) + Number(style.width) <= viewport.width);
    }
  }
});
