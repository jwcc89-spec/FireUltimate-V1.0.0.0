/** Named actions and the lowest role allowed to do each one, until a department changes it. */
import { ACCESS_CATALOG } from "./accessCatalog.mjs";

export const PERMISSIONS = ACCESS_CATALOG.map((item) => ({
  key: item.key,
  label: item.label,
  minimumRole: item.minimumRole,
}));

const PERMISSION_BY_KEY = new Map(PERMISSIONS.map((item) => [item.key, item]));

export const ROLE_LEVEL = {
  user: 10,
  subadmin: 30,
  admin: 40,
  superadmin: 50,
};

export function parseRole(role) {
  const value = String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (value === "super_admin") return "superadmin";
  if (value === "sub_admin") return "subadmin";
  if (value === "user" || value === "subadmin" || value === "admin" || value === "superadmin") {
    return value;
  }
  return null;
}

export function canonicalRole(role) {
  return parseRole(role) ?? "user";
}

export function roleLevel(role) {
  return ROLE_LEVEL[canonicalRole(role)] ?? ROLE_LEVEL.user;
}

/** Superadmin accounts belong to Fire Ultimate HQ. Only another superadmin sees them in people lists. */
export function withoutHiddenSuperadmins(rows, viewerRole, roleOf = (row) => row.role) {
  if (canonicalRole(viewerRole) === "superadmin") return rows;
  return rows.filter((row) => canonicalRole(roleOf(row)) !== "superadmin");
}

export function permissionForRequest(method, path, body) {
  const upper = String(method || "").toUpperCase();
  const verb = upper === "HEAD" ? "GET" : upper;
  let route = String(path || "").split("?")[0];
  if (route.length > 1 && route.endsWith("/")) route = route.slice(0, -1);

  if (verb === "GET" && route === "/api/permissions") return null;
  if ((verb === "GET" || verb === "PUT") && route === "/api/permissions/policy") {
    return "settings.department";
  }
  if (verb === "GET" && route === "/api/access/catalog") return "settings.department";
  if ((verb === "GET" || verb === "PUT") && route === "/api/access/grants") return "settings.department";
  if (verb === "GET" && route === "/api/access/who") return "settings.department";
  if (verb === "GET" && route === "/api/account-audit") return "users.manage";
  // The bell and each person's own channel choices are open to any signed-in member (filtered to that person).
  if (/^\/api\/notifications\/(rules(\/[^/]+)?|settings|outbox)$/.test(route)) return "notifications.manage";
  if (verb === "GET" && route === "/api/groups") return "groups.manage";
  if (verb === "POST" && route === "/api/groups") return "groups.manage";
  if (verb === "PATCH" && /^\/api\/groups\/[^/]+$/.test(route)) return "groups.manage";
  if (verb === "DELETE" && /^\/api\/groups\/[^/]+$/.test(route)) return "groups.manage";
  if (verb === "GET" && /^\/api\/groups\/[^/]+\/permissions$/.test(route)) return "groups.manage";
  if (verb === "PUT" && /^\/api\/groups\/[^/]+\/permissions$/.test(route)) return "groups.manage";

  if (verb === "POST" && route === "/api/users") return "users.manage";
  if (verb === "PATCH" && /^\/api\/users\/[^/]+$/.test(route)) return "users.manage";
  if (verb === "DELETE" && /^\/api\/users\/[^/]+$/.test(route)) return "users.manage";
  if (verb === "POST" && /^\/api\/users\/[^/]+\/reset-password$/.test(route)) return "users.manage";
  // GET/POST /api/auth/pin is each member's own PIN; resetting someone else's is an account change.
  if (verb === "POST" && /^\/api\/users\/[^/]+\/reset-pin$/.test(route)) return "users.manage";

  // GET /api/personnel picks users.manage or ems.manage fields in the route; /api/personnel/me is each member's own record.
  if (verb === "POST" && route === "/api/personnel/import") return "users.manage";
  if (verb === "PATCH" && /^\/api\/personnel\/(?!me$)[^/]+\/ems$/.test(route)) return "ems.manage";
  if (verb === "PATCH" && /^\/api\/personnel\/(?!me$)[^/]+$/.test(route)) return "users.manage";

  if (verb === "POST" && route === "/api/department-details") return "settings.department";

  if (verb === "GET" && (route === "/api/incidents" || /^\/api\/incidents\/[^/]+$/.test(route))) {
    return "incidents.view";
  }
  if (verb === "POST" && route === "/api/incidents") return "incidents.create";
  if (verb === "DELETE" && /^\/api\/incidents\/[^/]+$/.test(route)) return "incidents.delete";
  if (verb === "PATCH" && /^\/api\/incidents\/[^/]+$/.test(route)) {
    if (body && typeof body === "object" && Object.prototype.hasOwnProperty.call(body, "deletedAt")) {
      return "incidents.delete";
    }
    return "incidents.create";
  }

  if (verb === "GET" && route === "/api/neris/removed-reports") return "incidents.view";
  if ((verb === "GET" || verb === "PATCH" || verb === "DELETE") && /^\/api\/neris\/drafts\/[^/]+$/.test(route)) {
    return "reports.edit";
  }
  if (verb === "GET" && /^\/api\/neris\/drafts\/[^/]+\/history$/.test(route)) {
    return "reports.edit";
  }
  if (verb === "POST" && /^\/api\/neris\/drafts\/[^/]+\/unlock$/.test(route)) {
    return "reports.edit";
  }
  if (verb === "PATCH" && route === "/api/department-shared-settings") {
    return "settings.department";
  }
  if (
    (verb === "POST" && (route === "/api/neris/export" || route === "/api/neris/validate")) ||
    ((verb === "GET" || verb === "POST") && route === "/api/neris/export-history")
  ) {
    return "neris.export";
  }
  if (verb === "PATCH" && route === "/api/neris/settings") return "neris.settings";
  if (verb !== "GET" && route === "/api/neris/field-layout") return "neris.settings";
  if (route === "/api/neris/debug" || route.startsWith("/api/neris/debug/")) return "neris.debug";

  if (
    verb === "GET" &&
    (route === "/api/fire-recovery/incidents" || /^\/api\/fire-recovery\/incidents\/[^/]+$/.test(route))
  ) {
    return "billing.view";
  }
  if (
    verb === "POST" &&
    (route === "/api/fire-recovery/submit" ||
      route === "/api/fire-recovery/preview" ||
      route === "/api/fire-recovery/billing-status")
  ) {
    return "billing.submit";
  }
  if ((verb === "GET" || verb === "PATCH") && route === "/api/fire-recovery/settings") {
    return "billing.settings";
  }

  if (verb === "GET" && (route === "/api/cad/emails" || route.startsWith("/api/cad/emails/"))) {
    return "cad.emails.view";
  }
  if ((verb === "GET" || verb === "PATCH") && (route === "/api/cad/parsing-config" || route === "/api/cad/allowlist")) {
    return "cad.rules";
  }

  if (verb === "POST" && route === "/api/schedule-assignments") return "schedule.edit";

  // --- Lane A additions ---
  // Starting rule for every sprint module: view to read, manage to change. A lane that opens a member action adds it above its line.
  if (/^\/api\/time-off(\/.*)?$/.test(route)) return verb === "GET" ? "timeOff.view" : "timeOff.manage";
  if (/^\/api\/job-board(\/.*)?$/.test(route)) return verb === "GET" ? "jobBoard.view" : "jobBoard.manage";
  if (/^\/api\/ot-callouts(\/.*)?$/.test(route)) return verb === "GET" ? "otCallout.view" : "otCallout.manage";
  if (/^\/api\/ot-equalization(\/.*)?$/.test(route)) return verb === "GET" ? "otEqualization.view" : "otEqualization.manage";
  if (/^\/api\/vacation-bid(\/.*)?$/.test(route)) return verb === "GET" ? "vacationBid.view" : "vacationBid.manage";
  // Admin only until A4 opens each member's own page.
  if (/^\/api\/person-hub(\/.*)?$/.test(route)) return "users.manage";
  // The qualification list and what each person holds: the same right that saves Schedule Settings.
  if (/^\/api\/qualifications(\/.*)?$/.test(route)) return "settings.department";

  if (verb === "POST" && route === "/api/maintenance/records") return "maintenance.submit";
  if (verb === "PATCH" && /^\/api\/maintenance\/records\/[^/]+$/.test(route)) return "maintenance.submit";
  if (verb === "POST" && /^\/api\/maintenance\/records\/[^/]+\/comments$/.test(route)) return "maintenance.submit";
  // Equipment items and equipment records: the handler checks equipment.manage, hose.manage or
  // scba.manage by the item's type; apparatus records still need maintenance.manage there.
  if (verb === "DELETE" && /^\/api\/maintenance\/records\/[^/]+$/.test(route)) return "maintenance.submit";
  if (verb !== "GET" && route === "/api/equipment/inventory") return "maintenance.manage";
  if (verb !== "GET" && /^\/api\/equipment(\/[^/]+)?$/.test(route)) return "maintenance.submit";
  if (verb !== "GET" && /^\/api\/maintenance\/(types|vendors|schedules)(\/[^/]+)?$/.test(route)) {
    return "maintenance.manage";
  }
  if (verb === "POST" && route === "/api/maintenance/parts") return "maintenance.manage";
  if (verb !== "GET" && /^\/api\/maintenance\/parts\/[^/]+(\/stock)?$/.test(route)) return "maintenance.manage";
  if (verb !== "GET" && /^\/api\/inspections\/templates(\/[^/]+)?$/.test(route)) return "maintenance.manage";
  if (verb === "POST" && route === "/api/inspections") return "maintenance.submit";
  if (verb === "PATCH" && /^\/api\/inspections\/[^/]+$/.test(route)) return "maintenance.submit";
  if (verb === "DELETE" && /^\/api\/inspections\/[^/]+$/.test(route)) return "maintenance.manage";

  // Viewing the map, looking up an address, and checking a district are open to any signed-in member.
  // Geocode and district stay unmapped on purpose: they do not save anything.
  if (verb !== "GET" && /^\/api\/maps\/marker-types(\/[^/]+)?$/.test(route)) return "maps.manage";
  if (verb !== "GET" && /^\/api\/maps\/markers(\/[^/]+)?$/.test(route)) return "maps.manage";
  if (verb !== "GET" && /^\/api\/geofences(\/[^/]+)?$/.test(route)) return "maps.manage";
  // The call location only caches a map point on the call, so viewing calls is enough.
  if (verb === "POST" && route === "/api/maps/incident-location") return "incidents.view";

  if (verb === "GET" && /^\/api\/displays\/boards\/[^/]+\/(feed|pulse)$/.test(route)) return "incidents.view";
  if (verb !== "GET" && /^\/api\/displays\/(boards|announcements|events)(\/[^/]+)?$/.test(route)) {
    return "displays.manage";
  }

  if (verb === "POST" && route === "/api/checklists/submissions") return "inventory.complete";
  if (verb !== "GET" && /^\/api\/checklists\/submissions\/[^/]+(\/review)?$/.test(route)) return "inventory.manage";
  if (verb !== "GET" && /^\/api\/checklists\/(templates|assignments|kits)(\/[^/]+)?$/.test(route)) {
    return "inventory.manage";
  }

  // Sealed kits: a reseal needs inventory.complete; the route also checks controlled.sign for each drug-box signer.
  if (verb === "POST" && /^\/api\/kit-seals\/[^/]+\/reseal$/.test(route)) return "inventory.complete";
  if (/^\/api\/kit-seals(\/.*)?$/.test(route)) return verb === "GET" ? "page.kits.view" : "inventory.manage";
  // Controlled substances: counts and events need two PIN signers, each checked for controlled.sign in the route.
  if (/^\/api\/controlled\/reports(\/.*)?$/.test(route)) return "controlled.manage";
  if (verb !== "GET" && /^\/api\/controlled\/(drugs|lots|drug-boxes|settings)(\/[^/]+)?$/.test(route)) return "controlled.manage";
  if (verb === "GET" && route === "/api/controlled/drug-boxes") return "controlled.manage";
  if (verb === "POST" && /^\/api\/controlled\/(counts|counts\/preview|events)$/.test(route)) return "controlled.sign";
  if (verb === "GET" && route === "/api/controlled/events") return "controlled.sign";
  if (/^\/api\/controlled(\/.*)?$/.test(route)) return verb === "GET" ? "page.controlledSubstances.view" : "controlled.manage";

  // --- Lane C additions ---
  if (/^\/api\/supplies(\/.*)?$/.test(route)) return verb === "GET" ? "supplies.view" : "supplies.manage";
  if (verb === "POST" && route === "/api/ppe/events") return "ppe.view";
  if (/^\/api\/ppe(\/.*)?$/.test(route)) return verb === "GET" ? "ppe.view" : "ppe.manage";
  if (/^\/api\/journal(\/.*)?$/.test(route)) return verb === "GET" ? "journal.view" : "journal.manage";
  if (/^\/api\/analytics(\/.*)?$/.test(route)) return verb === "GET" ? "analytics.view" : "analytics.manage";

  // Each member saves or resets only their own dashboard layout; the department default is admin-only.
  if (verb !== "GET" && route === "/api/dashboard/layout/default") return "displays.manage";

  // Reading published policies is open to members; drafts are filtered in the route.
  if (/^\/api\/policies\/(assignments|templates|rules|people)(\/.*)?$/.test(route)) return "policies.manage";
  if (verb === "GET" && /^\/api\/policies\/[^/]+\/status$/.test(route)) return "policies.manage";
  if (verb !== "GET" && /^\/api\/policies\/categories(\/[^/]+)?$/.test(route)) return "policies.manage";
  if (verb === "POST" && /^\/api\/policies\/[^/]+\/acknowledge$/.test(route)) return "policies.acknowledge";
  if (verb === "POST" && /^\/api\/policies\/[^/]+\/publish$/.test(route)) return "policies.manage";
  if (verb === "POST" && route === "/api/policies") return "policies.manage";
  if ((verb === "PATCH" || verb === "DELETE") && /^\/api\/policies\/[^/]+$/.test(route)) return "policies.manage";

  // Properties, contacts, pre-plans and call history are read by anyone who can view calls;
  // changing them (including import) needs prevention.manage.
  if (verb === "GET" && /^\/api\/prevention(\/.*)?$/.test(route)) return "incidents.view";
  // Anyone in the department can start and complete an inspection; scheduling, editing and templates need prevention.manage.
  if (verb === "POST" && /^\/api\/prevention\/inspections\/[^/]+\/(start|complete)$/.test(route)) return "incidents.view";
  if (verb !== "GET" && /^\/api\/prevention\/(properties|contacts|preplans|inspections|inspection-templates)(\/.*)?$/.test(route)) {
    return "prevention.manage";
  }

  // EMS Quality Management: reviewers need ems.qm.clinical, which everyone with ems.qm also holds (see clinicalQm.mjs).
  // A Clinical-only holder is limited to the Clinical review type inside the QM routes. QM settings check ems.qm or
  // ems.manage in the route; saving needs ems.manage.
  if (verb === "PUT" && route === "/api/ems/qm/settings") return "ems.manage";
  if (verb === "GET" && route === "/api/ems/qm/settings") return null;
  if (/^\/api\/ems\/qm(\/.*)?$/.test(route)) return "ems.qm.clinical";

  // Custom fields: definitions carry no patient data (any member reads them); placing them is checked per module in the route.
  // Shared answers belong to a call: reading needs incidents.view, saving from the NERIS report needs reports.edit.
  if (verb === "GET" && route === "/api/custom-fields/values") return "incidents.view";
  if (verb === "PUT" && route === "/api/custom-fields/values") return "reports.edit";

  // EMS reports hold patient information, so even reading them needs ems.write (unlike most module reads).
  if (verb === "DELETE" && /^\/api\/ems\/reports\/[^/]+$/.test(route)) return "ems.review";
  if (verb !== "GET" && route === "/api/ems/settings") return "ems.manage";
  if (verb !== "GET" && /^\/api\/ems\/lists(\/.*)?$/.test(route)) return "ems.manage";
  if (/^\/api\/ems(\/.*)?$/.test(route)) return "ems.write";

  // --- Lane B additions --- (no server routes yet: Preview pages save nothing)
  return null;
}

/** A person may change their own display name without the manage-accounts permission. */
export function isSelfNameOnlyUserPatch(method, path, body, auth) {
  if (String(method || "").toUpperCase() !== "PATCH") return false;
  const match = String(path || "").match(/^\/api\/users\/([^/]+)$/);
  if (!match || !auth || auth.userId !== match[1]) return false;
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const keys = Object.keys(body);
  return keys.length > 0 && keys.every((key) => key === "name");
}

export async function loadPolicy(prisma, tenantId, actorRole) {
  const rows = await prisma.rolePermission.findMany({ where: { tenantId } });
  const overrides = new Map(rows.map((row) => [row.permission, parseRole(row.minimumRole)]));
  const actorIsSuperadmin = canonicalRole(actorRole) === "superadmin";
  const policy = PERMISSIONS.map((item) => {
    const stored = overrides.get(item.key);
    const minimumRole = stored ?? item.minimumRole;
    return {
      permission: item.key,
      label: item.label,
      minimumRole,
      defaultMinimumRole: item.minimumRole,
    };
  }).filter((item) => actorIsSuperadmin || item.minimumRole !== "superadmin");
  const grants = {};
  for (const item of policy) {
    grants[item.permission] = roleLevel(actorRole) >= roleLevel(item.minimumRole);
  }
  return { policy, grants };
}

export async function minimumRoleFor(prisma, tenantId, permission) {
  const known = PERMISSION_BY_KEY.get(permission);
  if (!known) return null;
  const row = await prisma.rolePermission.findUnique({
    where: { tenantId_permission: { tenantId, permission } },
  });
  return parseRole(row?.minimumRole) ?? known.minimumRole;
}

export function policyChangeError(actorRole, currentMinimum, nextMinimum) {
  if (roleLevel(actorRole) < roleLevel(currentMinimum)) {
    return "You cannot change a permission you do not have.";
  }
  if (roleLevel(nextMinimum) > roleLevel(actorRole)) {
    return "You cannot set a permission above your own role.";
  }
  return null;
}

async function countWithRole(prisma, tenantId, role) {
  const users = await prisma.user.findMany({
    where: { tenantId },
    select: { role: true },
  });
  return users.filter((row) => canonicalRole(row.role) === role).length;
}

export async function accountChangeError(prisma, tenantId, actor, change) {
  if (!actor?.userId) return "Sign in required.";
  const action = change.action;
  const target = change.target ?? null;
  const actorRole = canonicalRole(actor.role);
  const actorLevel = roleLevel(actorRole);
  const targetRole = target ? canonicalRole(target.role) : null;
  const self = Boolean(target && actor.userId === target.id);
  const nextRole =
    action === "delete" ? null : canonicalRole(change.nextRole ?? targetRole ?? "user");

  if ((action === "create" || action === "update") && roleLevel(nextRole) > actorLevel) {
    return "You cannot assign a role above your own.";
  }
  if (action === "update" && self && targetRole && roleLevel(nextRole) > roleLevel(targetRole)) {
    return "You cannot raise your own role.";
  }
  if (target && !self && targetRole === "superadmin" && actorRole !== "superadmin") {
    return "Admins cannot change or delete a superadmin.";
  }
  if (target && !self && actorRole === "subadmin" && roleLevel(targetRole) >= actorLevel) {
    return "A subadmin cannot change or delete another subadmin or a higher role.";
  }
  if (target && !self && roleLevel(targetRole) > actorLevel) {
    return "You cannot change an account above your own role.";
  }

  const removesSuperadmin =
    targetRole === "superadmin" && (action === "delete" || nextRole !== "superadmin");
  const removesAdmin =
    targetRole === "admin" && (action === "delete" || (action === "update" && nextRole !== "admin"));
  if (removesSuperadmin) {
    const count = await countWithRole(prisma, tenantId, "superadmin");
    if (count <= 1) return "This department must keep at least one superadmin.";
  }
  if (removesAdmin) {
    const count = await countWithRole(prisma, tenantId, "admin");
    if (count <= 1) return "This department must keep at least one admin.";
  }
  return null;
}

function safeDetail(detail) {
  return String(detail ?? "")
    .replace(/password\s*[:=]\s*\S+/gi, "password=[removed]")
    .slice(0, 500);
}

export async function writeAccountAudit(prisma, entry) {
  await prisma.accountAuditLog.create({
    data: {
      tenantId: entry.tenantId,
      actorUserId: entry.actorUserId || null,
      actorUsername: String(entry.actorUsername || "").slice(0, 200),
      action: String(entry.action || "").slice(0, 40),
      targetUsername: String(entry.targetUsername || "").slice(0, 200),
      detail: safeDetail(entry.detail),
    },
  });
}
