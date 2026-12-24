import { ACCESS_CATALOG, ACCESS_CATALOG_BY_KEY, ACCESS_KEYS } from "./accessCatalog.mjs";
import { applyClinicalQmScope } from "./clinicalQm.mjs";
import { canonicalRole, parseRole, roleLevel } from "./permissions.mjs";

function userIdOf(request) {
  return String(request?.auth?.userId ?? "").trim();
}

function defaultMinimums() {
  return Object.fromEntries(ACCESS_CATALOG.map((item) => [item.key, item.minimumRole]));
}

function normalizeEffect(value) {
  return String(value ?? "").trim().toLowerCase() === "deny" ? "deny" : "allow";
}

function emptyGrants() {
  return Object.fromEntries(ACCESS_KEYS.map((key) => [key, false]));
}

function cacheableAccess(request, access) {
  request.access = access;
  return access;
}

export async function resolveAccess(prisma, request) {
  const tenantId = String(request?.tenant?.id ?? "").trim();
  const role = canonicalRole(request?.auth?.role);
  const currentUserId = userIdOf(request);
  if (request?.access && request.access.tenantId === tenantId && request.access.userId === currentUserId) {
    return request.access;
  }

  const minimumRoles = defaultMinimums();
  if (!tenantId) {
    return cacheableAccess(request, {
      tenantId: "",
      role,
      userId: currentUserId,
      groupIds: [],
      grants: emptyGrants(),
      minimumRoles,
      canEditAccess: false,
    });
  }

  let overrides = [];
  if (typeof prisma?.rolePermission?.findMany === "function") {
    overrides = await prisma.rolePermission.findMany({
      where: { tenantId },
      select: { permission: true, minimumRole: true },
    });
  } else if (typeof prisma?.rolePermission?.findUnique === "function") {
    const rows = await Promise.all(
      ACCESS_KEYS.map(async (permission) => {
        const row = await prisma.rolePermission.findUnique({
          where: { tenantId_permission: { tenantId, permission } },
          select: { minimumRole: true },
        });
        return row ? { permission, minimumRole: row.minimumRole } : null;
      }),
    );
    overrides = rows.filter(Boolean);
  }
  for (const row of overrides) {
    if (!ACCESS_CATALOG_BY_KEY.has(row.permission)) continue;
    const parsed = parseRole(row.minimumRole);
    if (parsed) minimumRoles[row.permission] = parsed;
  }

  if (role === "superadmin") {
    const grants = Object.fromEntries(ACCESS_KEYS.map((key) => [key, true]));
    return cacheableAccess(request, {
      tenantId,
      role,
      userId: currentUserId,
      groupIds: [],
      grants,
      minimumRoles,
      canEditAccess: true,
    });
  }

  const groupRows = currentUserId && typeof prisma?.groupMember?.findMany === "function"
    ? await prisma.groupMember.findMany({
        where: {
          tenantId,
          userId: currentUserId,
          group: { tenantId, deletedAt: null },
        },
        select: { groupId: true },
      })
    : [];
  const groupIds = [...new Set(groupRows.map((row) => String(row.groupId ?? "").trim()).filter(Boolean))];

  const grantFilters = [
    ...(currentUserId ? [{ userId: currentUserId }] : []),
    ...(groupIds.length > 0 ? [{ groupId: { in: groupIds } }] : []),
  ];
  const grantRows = grantFilters.length > 0 && typeof prisma?.accessGrant?.findMany === "function"
    ? await prisma.accessGrant.findMany({
        where: {
          tenantId,
          permission: { in: ACCESS_KEYS },
          OR: grantFilters,
        },
        select: { permission: true, effect: true, userId: true, groupId: true },
      })
    : [];

  const personEffects = new Map();
  const groupEffects = new Map();
  for (const row of grantRows) {
    const permission = String(row.permission ?? "");
    if (!ACCESS_CATALOG_BY_KEY.has(permission)) continue;
    const effect = normalizeEffect(row.effect);
    if (row.userId) {
      personEffects.set(permission, effect);
      continue;
    }
    if (!row.groupId) continue;
    const bucket = groupEffects.get(permission) ?? { allow: false, deny: false };
    bucket[effect] = true;
    groupEffects.set(permission, bucket);
  }

  const grants = {};
  for (const key of ACCESS_KEYS) {
    const person = personEffects.get(key);
    if (person === "deny") {
      grants[key] = false;
      continue;
    }
    if (person === "allow") {
      grants[key] = true;
      continue;
    }
    const group = groupEffects.get(key);
    if (group?.deny) {
      grants[key] = false;
      continue;
    }
    if (group?.allow) {
      grants[key] = true;
      continue;
    }
    grants[key] = roleLevel(role) >= roleLevel(minimumRoles[key]);
  }

  const scoped = applyClinicalQmScope(role, grants);
  return cacheableAccess(request, {
    tenantId,
    role,
    userId: currentUserId,
    groupIds,
    grants: scoped.grants,
    minimumRoles,
    canEditAccess: roleLevel(role) >= roleLevel("admin"),
    clinicalQmOnly: scoped.clinicalQmOnly,
    clinicalQmLockdown: scoped.clinicalQmLockdown,
  });
}

/**
 * Everyone in one department and whether they hold one permission, with the rule that decided it.
 * Must follow the same precedence as resolveAccess (access.test.mjs checks they agree).
 */
export async function whoHasAccess(prisma, tenantId, permission) {
  const key = String(permission ?? "").trim();
  const item = ACCESS_CATALOG_BY_KEY.get(key);
  if (!tenantId || !item) return [];
  const [override, users, groups, memberships, grantRows] = await Promise.all([
    prisma.rolePermission.findUnique({
      where: { tenantId_permission: { tenantId, permission: key } },
      select: { minimumRole: true },
    }),
    prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true, role: true } }),
    prisma.group.findMany({ where: { tenantId, deletedAt: null }, select: { id: true, name: true } }),
    prisma.groupMember.findMany({
      where: { tenantId, group: { tenantId, deletedAt: null } },
      select: { userId: true, groupId: true },
    }),
    prisma.accessGrant.findMany({
      where: { tenantId, permission: key },
      select: { effect: true, userId: true, groupId: true },
    }),
  ]);
  const minimumRole = parseRole(override?.minimumRole) ?? item.minimumRole;
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const groupsByUser = new Map();
  for (const row of memberships) {
    if (!groupNames.has(row.groupId)) continue;
    const bucket = groupsByUser.get(row.userId) ?? [];
    bucket.push(row.groupId);
    groupsByUser.set(row.userId, bucket);
  }
  const personEffects = new Map();
  const groupEffects = new Map();
  for (const row of grantRows) {
    const effect = normalizeEffect(row.effect);
    if (row.userId) personEffects.set(row.userId, effect);
    else if (row.groupId) groupEffects.set(row.groupId, effect);
  }

  return users.map((user) => {
    const role = canonicalRole(user.role);
    const base = { userId: user.id, username: user.username, role };
    if (role === "superadmin") return { ...base, hasAccess: true, reason: "Superadmin" };
    const person = personEffects.get(user.id);
    if (person) {
      return { ...base, hasAccess: person === "allow", reason: person === "allow" ? "Person Allow" : "Person Deny" };
    }
    const userGroups = groupsByUser.get(user.id) ?? [];
    const denyGroup = userGroups.find((groupId) => groupEffects.get(groupId) === "deny");
    if (denyGroup) return { ...base, hasAccess: false, reason: `Group Deny: ${groupNames.get(denyGroup)}` };
    const allowGroup = userGroups.find((groupId) => groupEffects.get(groupId) === "allow");
    if (allowGroup) return { ...base, hasAccess: true, reason: `Group Allow: ${groupNames.get(allowGroup)}` };
    const allowed = roleLevel(role) >= roleLevel(minimumRole);
    return { ...base, hasAccess: allowed, reason: allowed ? "Role" : "Role too low" };
  });
}

/** Permissions only a superadmin can hold are left out for everyone else, so departments never see that role. */
export function isHiddenPermission(key, viewerRole, minimumRoles = {}) {
  if (canonicalRole(viewerRole) === "superadmin") return false;
  const item = ACCESS_CATALOG_BY_KEY.get(key);
  if (!item) return true;
  return canonicalRole(minimumRoles[key] ?? item.minimumRole) === "superadmin";
}

/** Hidden keys stay in the map as false: a missing key would fall back to the old role rules in the browser and show the page. */
export function withoutHiddenPermissions(grants, viewerRole, minimumRoles = {}) {
  return Object.fromEntries(
    Object.entries(grants).map(([key, value]) => [key, isHiddenPermission(key, viewerRole, minimumRoles) ? false : value]),
  );
}

/** Keys only a superadmin can use in this department (catalog default or a department override); empty for everyone else. */
export function superadminOnlyKeys(viewerRole, minimumRoles = {}) {
  if (canonicalRole(viewerRole) !== "superadmin") return [];
  return ACCESS_KEYS.filter((key) => canonicalRole(minimumRoles[key] ?? ACCESS_CATALOG_BY_KEY.get(key)?.minimumRole) === "superadmin");
}

export async function hasPermission(prisma, request, permission) {
  const key = String(permission ?? "").trim();
  if (!ACCESS_CATALOG_BY_KEY.has(key)) return false;
  const access = await resolveAccess(prisma, request);
  return Boolean(access.grants[key]);
}
