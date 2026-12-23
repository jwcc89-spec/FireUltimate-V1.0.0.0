import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isStateRequired } from "./emsForm";
import { requiredOnlyFields } from "./requiredOnly";

const REQUIRED = "eResponse.08";
const OPTIONAL = "eResponse.19";

describe("requiredOnlyFields", () => {
  it("uses keys that are and are not Illinois-required", () => {
    assert.equal(isStateRequired(REQUIRED), true);
    assert.equal(isStateRequired(OPTIONAL), false);
  });

  it("keeps required fields and hides empty optional ones", () => {
    const shown = requiredOnlyFields([{ key: REQUIRED }, { key: OPTIONAL }], {});
    assert.deepEqual(shown.map((field) => field.key), [REQUIRED]);
  });

  it("keeps an optional field that already has a value", () => {
    const shown = requiredOnlyFields([{ key: OPTIONAL }], { [OPTIONAL]: "12345" });
    assert.deepEqual(shown.map((field) => field.key), [OPTIONAL]);
  });

  it("shows a department required-when field only while its condition is true", () => {
    const whenFlag = (key: string, payload: Record<string, unknown>) => key === OPTIONAL && payload.flag === "yes";
    assert.equal(requiredOnlyFields([{ key: OPTIONAL }], {}, whenFlag).length, 0);
    assert.equal(requiredOnlyFields([{ key: OPTIONAL }], { flag: "yes" }, whenFlag).length, 1);
  });

  it("hides Not Applicable fields, required or filled, until they apply", () => {
    const notApplicable = () => false;
    assert.equal(requiredOnlyFields([{ key: REQUIRED }, { key: OPTIONAL }], { [OPTIONAL]: "12345" }, undefined, notApplicable).length, 0);
    assert.equal(requiredOnlyFields([{ key: REQUIRED }], {}, undefined, () => true).length, 1);
  });

  it("hides a state-required field whose own rule says it is not required", () => {
    const field = { key: REQUIRED, notRequiredWhen: () => true };
    assert.equal(requiredOnlyFields([field], {}).length, 0);
  });
});
