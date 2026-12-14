import assert from "node:assert/strict";
import test from "node:test";
import type { EmsAgencySettings } from "../api/ems";
import type { CustomFieldDefinition } from "../api/customFields";
import { missingRequired } from "./emsClinical";
import { buildEmsLayout } from "./emsLayout";

const settings = {
  hiddenFields: [],
  requiredFields: ["eResponse.15"],
  requiredWhen: { "eScene.07": { key: "eResponse.05", values: ["2205001"] } },
  fieldButtons: { "eResponse.05": { mode: "buttons", codes: ["2205001", "2205003"] }, "eDispatch.02": { mode: "dropdown", codes: [] } },
} as unknown as EmsAgencySettings;

const district: CustomFieldDefinition = {
  id: "def-1",
  fieldKey: "district",
  chartKey: "custom.cf.district",
  label: "District",
  kind: "select",
  options: [
    { value: "North", label: "North" },
    { value: "South", label: "South" },
  ],
  linkedElement: "",
  placements: [
    { id: "p-1", definitionId: "def-1", module: "ems", sectionId: "incident", groupId: "response", label: "Run District", required: true, requiredWhen: {}, sortOrder: 0 },
    { id: "p-2", definitionId: "def-1", module: "neris", sectionId: "core", groupId: "", label: "", required: false, requiredWhen: {}, sortOrder: 0 },
  ],
};

const fieldsOf = (layout: ReturnType<typeof buildEmsLayout>, groupId: string) =>
  layout.sections.find((section) => section.id === "incident")?.groups.find((group) => group.id === groupId)?.fields ?? [];

test("Edit Fields layout: buttons, dropdown, custom fields and department-required rules", () => {
  const layout = buildEmsLayout(settings, [district]);
  const response = fieldsOf(layout, "response");
  const type = response.find((field) => field.key === "eResponse.05");
  if (type) assert.deepEqual(type.quick, ["2205001", "2205003"]);
  const custom = response.find((field) => field.key === "custom.cf.district");
  assert.equal(custom?.label, "Run District");
  assert.deepEqual(custom?.options?.map((option) => option.value), ["North", "South"]);
  assert.equal(layout.custom.get("custom.cf.district")?.placement.id, "p-1", "only the EMS placement shows on the chart");

  assert.equal(layout.isAgencyRequired("eResponse.15", {}), true);
  assert.equal(layout.isAgencyRequired("eScene.07", {}), false);
  assert.equal(layout.isAgencyRequired("eScene.07", { "eResponse.05": "2205001" }), true);
  assert.equal(layout.isAgencyRequired("custom.cf.district", {}), true);

  const missingLabels = (payload: Record<string, string>) =>
    missingRequired(payload, { sections: layout.sections, isAgencyRequired: layout.isAgencyRequired }).map((item) => item.label);
  assert.ok(missingLabels({}).includes("Run District"), "a required department field blocks Lock");
  assert.ok(!missingLabels({ "custom.cf.district": "North" }).includes("Run District"));
});

test("a linked department field uses the NEMSIS element's own key", () => {
  const linked = { ...district, chartKey: "eScene.23", linkedElement: "eScene.23", kind: "text" as const, options: [] };
  const layout = buildEmsLayout(settings, [linked]);
  assert.ok(fieldsOf(layout, "response").some((field) => field.key === "eScene.23"));
});
