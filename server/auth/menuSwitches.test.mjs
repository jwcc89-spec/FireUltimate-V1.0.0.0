import assert from "node:assert/strict";
import test from "node:test";
import {
  SWITCHABLE_MENUS,
  applyMenuSwitchesToGrants,
  disabledListFromChecks,
  isMenuOff,
  isRequestBlockedByMenuSwitch,
  menuSwitchView,
  normalizeDisabledMenus,
} from "./menuSwitches.mjs";

test("the switch list matches the menus in src/appData.ts", async () => {
  const { MAIN_MENUS } = await import("../../src/appData.ts");
  const notSwitchable = new Set(["dashboard", "adminFunctions", "training"]);
  const expected = MAIN_MENUS.filter((menu) => !notSwitchable.has(menu.id));
  assert.deepEqual(SWITCHABLE_MENUS.map((menu) => menu.path), expected.map((menu) => menu.path));
  for (const menu of expected) {
    const mine = SWITCHABLE_MENUS.find((entry) => entry.path === menu.path);
    assert.deepEqual(
      mine.submenus.map((submenu) => [submenu.path, submenu.accessKey]),
      menu.submenus.map((submenu) => [submenu.path, submenu.accessKey]),
      `${menu.path} pages changed in appData.ts; update server/auth/menuSwitches.mjs`,
    );
  }
});

test("every department starts with everything on", () => {
  for (const menu of SWITCHABLE_MENUS) {
    assert.equal(isMenuOff([], menu.path), false);
    for (const submenu of menu.submenus) assert.equal(isMenuOff([], submenu.path), false);
  }
  assert.deepEqual(normalizeDisabledMenus(undefined), []);
  assert.deepEqual(normalizeDisabledMenus(["/personnel", "/not-a-menu", 5, "+/assets"]), ["/personnel", "+/assets"]);
});

test("turning a menu off turns its pages and their API routes off", () => {
  const list = ["/personnel"];
  assert.equal(isMenuOff(list, "/personnel/schedule"), true);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/schedule-assignments"), true);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/trades/abc"), true);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/incidents"), false);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/auth/session"), false);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/permissions"), false);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/personnel/schedule"), false);
});

test("the most specific API prefix wins", () => {
  assert.equal(isRequestBlockedByMenuSwitch(["/reporting/qm"], "/api/ems/qm/reviews"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/reporting/qm"], "/api/ems/reports"), false);
  assert.equal(isRequestBlockedByMenuSwitch(["/reporting/ems"], "/api/ems/reports"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/assets/kits"], "/api/checklists/kits"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/assets/kits"], "/api/checklists/templates"), false);
});

test("one page on and the rest off keeps just that page", () => {
  const checks = {};
  for (const submenu of SWITCHABLE_MENUS.find((menu) => menu.path === "/personnel").submenus) {
    checks[submenu.path] = submenu.path === "/personnel/notifications";
  }
  const list = disabledListFromChecks(checks);
  assert.deepEqual(list.sort(), ["/personnel/certifications", "/personnel/schedule", "/personnel/trades"]);
  assert.equal(isMenuOff(list, "/personnel/notifications"), false);
  assert.equal(isMenuOff(list, "/personnel/schedule"), true);
  const grants = applyMenuSwitchesToGrants(
    { "page.schedule.view": true, "page.myNotifications.view": true, "page.trades.view": true },
    list,
  );
  assert.equal(grants["page.schedule.view"], false);
  assert.equal(grants["page.trades.view"], false);
  assert.equal(grants["page.myNotifications.view"], true);
});

test("no page on stores the menu itself; everything on stores nothing", () => {
  const off = {};
  const on = {};
  for (const submenu of SWITCHABLE_MENUS.find((menu) => menu.path === "/assets").submenus) {
    off[submenu.path] = false;
    on[submenu.path] = true;
  }
  assert.deepEqual(disabledListFromChecks(off), ["/assets"]);
  assert.deepEqual(disabledListFromChecks(on), []);
});

test("unchanged grants are returned as they are when nothing is off", () => {
  const grants = { "page.schedule.view": true };
  assert.equal(applyMenuSwitchesToGrants(grants, []), grants);
});

test("the HQ view shows every menu and page with its state", () => {
  const view = menuSwitchView(["/maintenance"]);
  const maintenance = view.find((menu) => menu.path === "/maintenance");
  assert.equal(maintenance.enabled, false);
  assert.ok(maintenance.submenus.every((submenu) => submenu.enabled === false));
  assert.equal(view.find((menu) => menu.path === "/personnel").enabled, true);
  assert.equal(view.find((menu) => menu.path === "/dashboard"), undefined);
  assert.equal(view.find((menu) => menu.path === "/admin-functions"), undefined);
});
