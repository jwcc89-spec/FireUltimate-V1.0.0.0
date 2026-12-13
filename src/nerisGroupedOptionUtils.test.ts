import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldPromoteSingleOptionSubgroup } from "./nerisGroupedOptionUtils.ts";

describe("shouldPromoteSingleOptionSubgroup", () => {
  it("promotes 2-segment location_use values so Primary location use stays one click", () => {
    assert.equal(shouldPromoteSingleOptionSubgroup("ASSEMBLY||RELIGIOUS"), true);
    assert.equal(shouldPromoteSingleOptionSubgroup("COMMERCIAL||RESTAURANT_CAFE"), true);
  });

  it("does not promote 3-segment incident types after search narrows to one leaf", () => {
    assert.equal(
      shouldPromoteSingleOptionSubgroup("HAZSIT||HAZARD_NONCHEM||MOTOR_VEHICLE_COLLISION"),
      false,
    );
    assert.equal(
      shouldPromoteSingleOptionSubgroup("MEDICAL||INJURY||MOTOR_VEHICLE_COLLISION"),
      false,
    );
  });
});
