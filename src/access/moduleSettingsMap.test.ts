import assert from "node:assert/strict";
import test from "node:test";
import { ACCESS_CATALOG_BY_KEY } from "../../server/auth/accessCatalog.mjs";
import { ALL_SUBMENU_PATHS } from "../appData";
import { MODULE_SETTINGS, moduleSettingsForMenu, moduleSettingsForPath } from "./moduleSettingsMap";

const MENU_PAGES = new Set(ALL_SUBMENU_PATHS);
const EXTRA_PAGES = new Set(["/reporting/ems/settings", "/admin-functions/department-details/incidents-setup", "/admin-functions/department-details/neris-configuration", "/admin-functions/department-details/fire-recovery"]);

test("every gear page and settings link is a real page", () => {
  for (const entry of MODULE_SETTINGS) {
    for (const page of entry.pages) {
      assert.ok(MENU_PAGES.has(page) || page.split("/").length === 2, `${entry.id} page ${page}`);
    }
    for (const link of entry.links) {
      const base = link.path.split("?")[0];
      assert.ok(MENU_PAGES.has(base) || EXTRA_PAGES.has(base), `${entry.id} link ${link.path}`);
    }
  }
});

test("settings links stay admin-only by default, so nobody gains a gear until a department grants it", () => {
  for (const entry of MODULE_SETTINGS) {
    for (const link of entry.links) {
      const row = ACCESS_CATALOG_BY_KEY.get(link.permission);
      assert.ok(row, `${link.permission} is in the catalog`);
      assert.ok(["admin", "superadmin"].includes(row.minimumRole), `${link.permission} default ${row.minimumRole}`);
    }
  }
});

test("pages and menus find their gear", () => {
  assert.equal(moduleSettingsForPath("/maintenance/logs")?.id, "maintenance");
  assert.equal(moduleSettingsForPath("/reporting/neris/fire-recovery")?.id, "neris");
  assert.equal(moduleSettingsForPath("/reporting/ems/settings")?.id, "ems");
  assert.equal(moduleSettingsForPath("/policies/builder")?.id, "policies");
  assert.equal(moduleSettingsForPath("/assets/hose"), undefined);
  assert.equal(moduleSettingsForPath("/admin-functions/hydrants"), undefined);
  assert.deepEqual(
    moduleSettingsForMenu("/maintenance").map((entry) => entry.id),
    ["maintenance", "equipmentMaintenance"],
  );
  assert.deepEqual(
    moduleSettingsForMenu("/assets").map((entry) => entry.id),
    ["kits"],
  );
  assert.deepEqual(
    moduleSettingsForMenu("/e-checks").map((entry) => entry.id),
    ["checklists"],
  );
  assert.deepEqual(moduleSettingsForMenu("/admin-functions"), []);
});
