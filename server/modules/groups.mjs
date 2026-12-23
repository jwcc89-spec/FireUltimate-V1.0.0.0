/**
 * Manage Groups (Stage 3): group list, members, and group-level permission grants.
 * Every query is tenant-scoped. Admins manage groups and grants.
 * Group leaders may add/remove members only when they already hold every allowed permission
 * granted by that group (excluding that same group's grants to prevent privilege escalation).
 */
import { isHiddenPermission } from "../auth/access.mjs";
import { ACCESS_CATALOG, ACCESS_CATALOG_BY_KEY, ACCESS_KEYS } from "../auth/accessCatalog.mjs";
import { canonicalRole, parseRole, roleLevel, withoutHiddenSuperadmins, writeAccountAudit } from "../auth/permissions.mjs";
import { PublicError } from "../http/publicError.mjs";
import { actorOf, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const ADMIN_LEVEL = roleLevel("admin");

/** effect "" means the override was removed. */
async function auditGroupPermission(prisma, request, tenantId, group, permission, effect) {
  const label = ACCESS_CATALOG_BY_KEY.get(permission)?.label ?? permission;
  await writeAccountAudit(prisma, {
    tenantId,
    actorUserId: request.auth?.userId ?? null,
    actorUsername: request.auth?.username ?? "",
    action: "access",
    targetUsername: `Group: ${group.name}`,
    detail: effect
      ? `Set "${label}" to ${effect === "allow" ? "Allow" : "Deny"}.`
      : `Removed override for "${label}".`,
  });
}

function forbidden(response, message) {
  response.status(403).json({ ok: false, code: "FORBIDDEN", message });
}

function isAdminActor(request) {
  return roleLevel(canonicalRole(request.auth?.role)) >= ADMIN_LEVEL;
}

function normalizeEffect(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "allow" || raw === "deny") return raw;
  return "";
}

function cleanGroupDraft(body, { partial = false } = {}) {
  const source = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const draft = {};
  if (!partial || Object.prototype.hasOwnProperty.call(source, "name")) {
    draft.name = text(source.name, 120);
    if (!draft.name) throw new PublicError("Enter a group name.");
  }
  if (!partial || Object.prototype.hasOwnProperty.call(source, "description")) {
    draft.description = text(source.description, 500);
  }
  if (partial && Object.keys(draft).length === 0) {
    throw new PublicError("Send at least one field to update.");
  }
  return draft;
}

export async function fullNameMap(prisma, tenantId) {
  const details = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  const names = details?.payloadJson?.userFullNames;
  const map = {};
  if (names && typeof names === "object" && !Array.isArray(names)) {
    for (const [username, fullName] of Object.entries(names)) {
      const key = String(username).trim().toLowerCase();
      if (!key) continue;
      map[key] = text(fullName, 200);
    }
  }
  return map;
}

export function fullNameFor(nameMap, username) {
  const key = String(username ?? "").trim().toLowerCase();
  return nameMap[key] || text(username, 200);
}

async function usersForTenant(prisma, tenantId, nameMap, viewerRole) {
  const users = await prisma.user.findMany({
    where: { tenantId },
    select: { id: true, username: true, role: true },
    orderBy: { username: "asc" },
  });
  return withoutHiddenSuperadmins(users, viewerRole).map((user) => ({
    userId: user.id,
    username: user.username,
    fullName: fullNameFor(nameMap, user.username),
    role: canonicalRole(user.role),
  }));
}

function defaultMinimums() {
  return Object.fromEntries(ACCESS_CATALOG.map((item) => [item.key, item.minimumRole]));
}

async function grantsWithoutGroup(prisma, request, tenantId, excludedGroupId) {
  const role = canonicalRole(request?.auth?.role);
  const userId = String(request?.auth?.userId ?? "").trim();
  const minimumRoles = defaultMinimums();
  const overrides = await prisma.rolePermission.findMany({
    where: { tenantId },
    select: { permission: true, minimumRole: true },
  });
  for (const row of overrides) {
    if (!ACCESS_CATALOG_BY_KEY.has(row.permission)) continue;
    const parsed = parseRole(row.minimumRole);
    if (parsed) minimumRoles[row.permission] = parsed;
  }

  if (role === "superadmin") {
    return Object.fromEntries(ACCESS_KEYS.map((key) => [key, true]));
  }

  const groupRows = userId
    ? await prisma.groupMember.findMany({
        where: {
          tenantId,
          userId,
          ...(excludedGroupId ? { groupId: { not: excludedGroupId } } : {}),
          group: { tenantId, deletedAt: null },
        },
        select: { groupId: true },
      })
    : [];
  const groupIds = [...new Set(groupRows.map((row) => String(row.groupId ?? "").trim()).filter(Boolean))];
  const grantFilters = [
    ...(userId ? [{ userId }] : []),
    ...(groupIds.length > 0 ? [{ groupId: { in: groupIds } }] : []),
  ];
  const grantRows = grantFilters.length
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
    if (!effect) continue;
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
  return grants;
}

async function uniqueGroupName(prisma, tenantId, groupId, name) {
  const rows = await prisma.group.findMany({
    where: { tenantId, deletedAt: null },
    select: { id: true, name: true },
  });
  const key = name.trim().toLowerCase();
  return !rows.some((row) => row.id !== groupId && String(row.name ?? "").trim().toLowerCase() === key);
}

async function requireGroup(prisma, tenantId, groupId) {
  const id = text(groupId, 100);
  if (!id) throw new PublicError("Choose a group.");
  const group = await prisma.group.findFirst({
    where: { id, tenantId, deletedAt: null },
    select: { id: true, name: true, description: true },
  });
  if (!group) throw new PublicError("That group was not found.");
  return group;
}

async function canLeaderManageMembers(prisma, request, tenantId, group) {
  const userId = String(request?.auth?.userId ?? "").trim();
  if (!userId) {
    return { allowed: false, message: "Sign in again, then try again." };
  }
  const membership = await prisma.groupMember.findFirst({
    where: {
      tenantId,
      groupId: group.id,
      userId,
      isLeader: true,
      group: { tenantId, deletedAt: null },
    },
    select: { id: true },
  });
  if (!membership) {
    return { allowed: false, message: "Only admins or group leaders can change members." };
  }
  const allowRows = await prisma.accessGrant.findMany({
    where: { tenantId, groupId: group.id, effect: "allow" },
    select: { permission: true },
  });
  if (allowRows.length === 0) return { allowed: true };
  const mine = await grantsWithoutGroup(prisma, request, tenantId, group.id);
  const missing = [...new Set(allowRows.map((row) => row.permission))].filter(
    (permission) => ACCESS_CATALOG_BY_KEY.has(permission) && !mine[permission],
  );
  if (missing.length > 0) {
    return {
      allowed: false,
      message:
        "You can only manage members for groups whose allowed permissions you already hold yourself.",
    };
  }
  return { allowed: true };
}

function sortMembers(members) {
  return [...members].sort((left, right) => {
    if (left.isLeader !== right.isLeader) return left.isLeader ? -1 : 1;
    return left.fullName.localeCompare(right.fullName, undefined, { numeric: true, sensitivity: "base" });
  });
}

async function groupsPayload(prisma, tenantId, viewerUserId, groupWhere, viewerRole) {
  const nameMap = await fullNameMap(prisma, tenantId);
  const [people, groups] = await Promise.all([
    usersForTenant(prisma, tenantId, nameMap, viewerRole),
    prisma.group.findMany({
      where: groupWhere,
      select: { id: true, name: true, description: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const groupIds = groups.map((group) => group.id);
  if (groupIds.length === 0) {
    return { groups: [], people };
  }
  const [memberRows, grantRows] = await Promise.all([
    prisma.groupMember.findMany({
      where: { tenantId, groupId: { in: groupIds } },
      select: { groupId: true, userId: true, isLeader: true, user: { select: { username: true, role: true } } },
    }),
    prisma.accessGrant.findMany({
      where: { tenantId, groupId: { in: groupIds } },
      select: { id: true, groupId: true, permission: true, effect: true },
    }),
  ]);
  const membersByGroup = new Map();
  for (const row of withoutHiddenSuperadmins(memberRows, viewerRole, (member) => member.user?.role)) {
    const bucket = membersByGroup.get(row.groupId) ?? [];
    bucket.push({
      userId: row.userId,
      username: row.user.username,
      fullName: fullNameFor(nameMap, row.user.username),
      isLeader: row.isLeader === true,
    });
    membersByGroup.set(row.groupId, bucket);
  }
  const grantsByGroup = new Map();
  for (const row of grantRows) {
    if (!ACCESS_CATALOG_BY_KEY.has(row.permission) || isHiddenPermission(row.permission, viewerRole)) continue;
    const bucket = grantsByGroup.get(row.groupId) ?? [];
    bucket.push({ id: row.id, permission: row.permission, effect: normalizeEffect(row.effect) || "allow" });
    grantsByGroup.set(row.groupId, bucket);
  }
  const data = groups.map((group) => {
    const members = sortMembers(membersByGroup.get(group.id) ?? []);
    const grants = [...(grantsByGroup.get(group.id) ?? [])].sort((a, b) =>
      a.permission.localeCompare(b.permission, undefined, { sensitivity: "base" }),
    );
    const mine = members.find((member) => member.userId === viewerUserId);
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      members,
      grants,
      mine: { isMember: Boolean(mine), isLeader: Boolean(mine?.isLeader) },
    };
  });
  return { groups: data, people };
}

async function requireAdminOrLeaderForMembers(prisma, request, response, tenantId, group) {
  if (isAdminActor(request)) return true;
  const leader = await canLeaderManageMembers(prisma, request, tenantId, group);
  if (!leader.allowed) {
    forbidden(response, leader.message || "You do not have permission to manage this group.");
    return false;
  }
  return true;
}

export function register(app, prisma) {
  app.get("/api/groups", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!isAdminActor(request)) {
        forbidden(response, "Only admins can open all groups. Group leaders can use My groups.");
        return;
      }
      const viewerUserId = String(request.auth?.userId ?? "");
      const data = await groupsPayload(prisma, tenantId, viewerUserId, { tenantId, deletedAt: null }, request.auth?.role);
      response.json({ ok: true, data: { mode: "all", ...data } });
    } catch (error) {
      sendError(response, error, "Could not load groups.");
    }
  });

  app.get("/api/groups/mine", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const viewerUserId = String(request.auth?.userId ?? "");
      if (!viewerUserId) {
        forbidden(response, "Sign in required.");
        return;
      }
      if (isAdminActor(request)) {
        const data = await groupsPayload(prisma, tenantId, viewerUserId, { tenantId, deletedAt: null }, request.auth?.role);
        response.json({ ok: true, data: { mode: "all", ...data } });
        return;
      }
      const ledRows = await prisma.groupMember.findMany({
        where: {
          tenantId,
          userId: viewerUserId,
          isLeader: true,
          group: { tenantId, deletedAt: null },
        },
        select: { groupId: true },
      });
      const ledIds = [...new Set(ledRows.map((row) => row.groupId))];
      const where = ledIds.length ? { tenantId, deletedAt: null, id: { in: ledIds } } : { tenantId, deletedAt: null, id: { in: ["__none__"] } };
      const data = await groupsPayload(prisma, tenantId, viewerUserId, where, request.auth?.role);
      response.json({ ok: true, data: { mode: "mine", ...data } });
    } catch (error) {
      sendError(response, error, "Could not load your groups.");
    }
  });

  app.post("/api/groups", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!isAdminActor(request)) {
        forbidden(response, "Only admins can create groups.");
        return;
      }
      const draft = cleanGroupDraft(request.body, { partial: false });
      const unique = await uniqueGroupName(prisma, tenantId, "", draft.name);
      if (!unique) {
        response.status(409).json({ ok: false, message: "A group with that name already exists." });
        return;
      }
      const actor = actorOf(request) || "system";
      const group = await prisma.group.create({
        data: {
          tenantId,
          name: draft.name,
          description: draft.description,
          createdBy: actor,
          updatedBy: actor,
        },
        select: { id: true, name: true, description: true },
      });
      response.status(201).json({ ok: true, data: group });
    } catch (error) {
      sendError(response, error, "Could not create the group.");
    }
  });

  app.patch("/api/groups/:groupId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!isAdminActor(request)) {
        forbidden(response, "Only admins can update groups.");
        return;
      }
      const group = await requireGroup(prisma, tenantId, request.params.groupId);
      const draft = cleanGroupDraft(request.body, { partial: true });
      if (draft.name) {
        const unique = await uniqueGroupName(prisma, tenantId, group.id, draft.name);
        if (!unique) {
          response.status(409).json({ ok: false, message: "A group with that name already exists." });
          return;
        }
      }
      await prisma.group.updateMany({
        where: { id: group.id, tenantId, deletedAt: null },
        data: { ...draft, updatedBy: actorOf(request) || "system" },
      });
      const updated = await prisma.group.findFirst({
        where: { id: group.id, tenantId, deletedAt: null },
        select: { id: true, name: true, description: true },
      });
      response.json({ ok: true, data: updated });
    } catch (error) {
      sendError(response, error, "Could not save the group.");
    }
  });

  app.delete("/api/groups/:groupId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!isAdminActor(request)) {
        forbidden(response, "Only admins can delete groups.");
        return;
      }
      const group = await requireGroup(prisma, tenantId, request.params.groupId);
      await prisma.group.updateMany({
        where: { id: group.id, tenantId, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actorOf(request) || "system" },
      });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the group.");
    }
  });

  app.post("/api/groups/:groupId/members", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const group = await requireGroup(prisma, tenantId, request.params.groupId);
      const allowed = await requireAdminOrLeaderForMembers(prisma, request, response, tenantId, group);
      if (!allowed) return;
      const userId = text(request.body?.userId, 100);
      if (!userId) throw new PublicError("Choose a member.");
      const user = await prisma.user.findFirst({ where: { id: userId, tenantId }, select: { id: true } });
      if (!user) {
        response.status(404).json({ ok: false, message: "That member was not found in this department." });
        return;
      }
      await prisma.groupMember.upsert({
        where: { tenantId_groupId_userId: { tenantId, groupId: group.id, userId } },
        update: { isLeader: Boolean(request.body?.isLeader), updatedBy: actorOf(request) || "system" },
        create: {
          tenantId,
          groupId: group.id,
          userId,
          isLeader: Boolean(request.body?.isLeader),
          createdBy: actorOf(request) || "system",
          updatedBy: actorOf(request) || "system",
        },
      });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not save this group member.");
    }
  });

  app.delete("/api/groups/:groupId/members/:userId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const group = await requireGroup(prisma, tenantId, request.params.groupId);
      const allowed = await requireAdminOrLeaderForMembers(prisma, request, response, tenantId, group);
      if (!allowed) return;
      const targetUserId = text(request.params.userId, 100);
      if (!targetUserId) {
        response.status(404).json({ ok: false, message: "That member was not found." });
        return;
      }
      const removed = await prisma.groupMember.deleteMany({
        where: { tenantId, groupId: group.id, userId: targetUserId },
      });
      if (!removed.count) {
        response.status(404).json({ ok: false, message: "That member was not found." });
        return;
      }
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not remove this member.");
    }
  });

  app.get("/api/groups/:groupId/permissions", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!isAdminActor(request)) {
        forbidden(response, "Only admins can edit group permissions.");
        return;
      }
      const group = await requireGroup(prisma, tenantId, request.params.groupId);
      const [rows, mine] = await Promise.all([
        prisma.accessGrant.findMany({
          where: { tenantId, groupId: group.id },
          select: { permission: true, effect: true },
        }),
        grantsWithoutGroup(prisma, request, tenantId, group.id),
      ]);
      const byPermission = new Map();
      for (const row of rows) {
        if (!ACCESS_CATALOG_BY_KEY.has(row.permission)) continue;
        const effect = normalizeEffect(row.effect);
        if (!effect) continue;
        byPermission.set(row.permission, effect);
      }
      response.json({
        ok: true,
        data: {
          group,
          catalog: ACCESS_CATALOG.filter((item) => !isHiddenPermission(item.key, request.auth?.role)).map((item) => ({
            key: item.key,
            label: item.label,
            section: item.section,
            kind: item.kind,
            effect: byPermission.get(item.key) ?? "",
            canGrant: canonicalRole(request.auth?.role) === "superadmin" ? true : Boolean(mine[item.key]),
          })),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load group permissions.");
    }
  });

  app.put("/api/groups/:groupId/permissions", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!isAdminActor(request)) {
        forbidden(response, "Only admins can set group permissions.");
        return;
      }
      const group = await requireGroup(prisma, tenantId, request.params.groupId);
      const permission = text(request.body?.permission, 120);
      if (!ACCESS_CATALOG_BY_KEY.has(permission) || isHiddenPermission(permission, request.auth?.role)) {
        response.status(400).json({ ok: false, message: "Unknown permission." });
        return;
      }
      const effect = normalizeEffect(request.body?.effect);
      const isSuper = canonicalRole(request.auth?.role) === "superadmin";
      if (!isSuper) {
        const mine = await grantsWithoutGroup(prisma, request, tenantId, group.id);
        if (!mine[permission]) {
          forbidden(response, "You can only set permissions you already hold.");
          return;
        }
      }
      if (!effect) {
        const removed = await prisma.accessGrant.deleteMany({
          where: { tenantId, groupId: group.id, permission },
        });
        if (removed.count > 0) {
          await auditGroupPermission(prisma, request, tenantId, group, permission, "");
        }
        response.json({ ok: true, removed: true });
        return;
      }
      await prisma.accessGrant.upsert({
        where: { tenantId_permission_groupId: { tenantId, permission, groupId: group.id } },
        update: { effect, updatedBy: actorOf(request) || "system" },
        create: {
          tenantId,
          groupId: group.id,
          permission,
          effect,
          createdBy: actorOf(request) || "system",
          updatedBy: actorOf(request) || "system",
        },
      });
      await auditGroupPermission(prisma, request, tenantId, group, permission, effect);
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not save this group permission.");
    }
  });
}
