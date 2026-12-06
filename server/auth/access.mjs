import { ACCESS_CATALOG, ACCESS_CATALOG_BY_KEY, ACCESS_KEYS } from "./accessCatalog.mjs";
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

  return cacheableAccess(request, {
    tenantId,
    role,
    userId: currentUserId,
    groupIds,
    grants,
    minimumRoles,
    canEditAccess: false,
  });
}

export async function hasPermission(prisma, request, permission) {
  const key = String(permission ?? "").trim();
  if (!ACCESS_CATALOG_BY_KEY.has(key)) return false;
  const access = await resolveAccess(prisma, request);
  return Boolean(access.grants[key]);
}
