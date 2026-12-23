import assert from "node:assert/strict";
import test from "node:test";
import { isPlatformHqRequest, platformHqSlug, platformTenantRow } from "./platformHq.mjs";

const request = (slug, role) => ({ tenant: { slug }, auth: { role } });

test("only a superadmin signed in on the HQ department qualifies", () => {
  assert.equal(isPlatformHqRequest(request("hq", "superadmin"), "hq"), true);
  assert.equal(isPlatformHqRequest(request("HQ", "super_admin"), "hq"), true);
  assert.equal(isPlatformHqRequest(request("cifpdil", "superadmin"), "hq"), false);
  assert.equal(isPlatformHqRequest(request("hq", "admin"), "hq"), false);
  assert.equal(isPlatformHqRequest(request("hq", "user"), "hq"), false);
});

test("nobody qualifies when the HQ slug is not set", () => {
  assert.equal(isPlatformHqRequest(request("hq", "superadmin"), ""), false);
  assert.equal(platformHqSlug({}), "");
  assert.equal(platformHqSlug({ PLATFORM_HQ_TENANT_SLUG: " HQ " }), "hq");
});

test("tenant rows show the primary hostname first and never include secrets", () => {
  const row = platformTenantRow({
    id: "t1",
    slug: "cifpdil",
    name: "Crescent-Iroquois",
    status: "active",
    fireRecoveryApiPassword: "secret",
    domains: [
      { hostname: "cifpdil.fireultimate.app", isPrimary: false },
      { hostname: "cifpdil.staging.fireultimate.app", isPrimary: true },
    ],
    _count: { users: 12 },
    createdAt: new Date("2026-01-02T03:04:05Z"),
  });
  assert.equal(row.hostname, "cifpdil.staging.fireultimate.app");
  assert.deepEqual(row.otherHostnames, ["cifpdil.fireultimate.app"]);
  assert.equal(row.userCount, 12);
  assert.equal("fireRecoveryApiPassword" in row, false);
});
