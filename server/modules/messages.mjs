/**
 * Messaging (Stage 10): conversations sent to groups or to named people.
 * Every query filters on request.tenant.id. A conversation goes to groups or to people, not both:
 * - Group conversations follow live group membership, plus the person who started it.
 *   Their ConversationParticipant rows are only read markers, never membership.
 * - People conversations follow their ConversationParticipant rows.
 * Picking groups needs messages.send.group; anyone can message people.
 */
import { hasPermission } from "../auth/access.mjs";
import { withoutHiddenSuperadmins } from "../auth/permissions.mjs";
import { PublicError } from "../http/publicError.mjs";
import { notifyEvent } from "../notifications/dispatch.mjs";
import { fullNameFor, fullNameMap } from "./groups.mjs";
import { sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const MAX_BODY = 4000;
const MAX_SUBJECT = 150;
const MAX_LIST = 200;
const MAX_THREAD = 500;
const MAX_UNREAD_SCAN = 2000;
const PREVIEW = 140;
const VIEW_KEY = "page.viewMessages.view";
const CREATE_KEY = "page.createMessage.view";
const GROUP_KEY = "messages.send.group";

export const MESSAGES_LINK = "/messaging/view-messages";

function userIdOf(request) {
  return String(request.auth?.userId ?? "").trim();
}

function forbidden(response, message) {
  response.status(403).json({ ok: false, code: "FORBIDDEN", message });
}

function idList(value, max = 100) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((entry) => text(entry, 100)).filter(Boolean))].slice(0, max);
}

function readBody(value) {
  const body = String(value ?? "").trim();
  if (!body) throw new PublicError("Type a message.");
  if (body.length > MAX_BODY) throw new PublicError(`Keep the message under ${MAX_BODY} characters.`);
  return body;
}

function preview(body) {
  const flat = String(body ?? "").replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW ? `${flat.slice(0, PREVIEW - 3)}...` : flat;
}

/** Conversations this person may open right now. */
export function visibleWhere(tenantId, userId) {
  return {
    tenantId,
    deletedAt: null,
    OR: [
      { createdById: userId },
      { groups: { none: {} }, participants: { some: { tenantId, userId } } },
      {
        groups: {
          some: { tenantId, group: { tenantId, deletedAt: null, members: { some: { tenantId, userId } } } },
        },
      },
    ],
  };
}

const CONVERSATION_SELECT = {
  id: true,
  subject: true,
  createdById: true,
  lastMessageAt: true,
  createdAt: true,
  groups: { select: { groupId: true, group: { select: { name: true, deletedAt: true } } } },
  participants: { select: { userId: true } },
};

async function findVisible(prisma, tenantId, userId, conversationId) {
  const id = text(conversationId, 100);
  if (!id) return null;
  return prisma.conversation.findFirst({
    where: { ...visibleWhere(tenantId, userId), id },
    select: CONVERSATION_SELECT,
  });
}

/** Everyone who belongs to a conversation now (live group members for group conversations). */
export async function conversationMemberIds(prisma, tenantId, conversation) {
  const ids = new Set([conversation.createdById]);
  const groupIds = conversation.groups.map((row) => row.groupId);
  if (groupIds.length > 0) {
    const rows = await prisma.groupMember.findMany({
      where: { tenantId, groupId: { in: groupIds }, group: { tenantId, deletedAt: null } },
      select: { userId: true },
    });
    for (const row of rows) ids.add(row.userId);
  } else {
    for (const row of conversation.participants) ids.add(row.userId);
  }
  return ids;
}

/** Unread messages per conversation for one person (messages from others after their read marker). */
export async function unreadCounts(prisma, tenantId, userId, conversations) {
  const counts = new Map();
  if (conversations.length === 0) return counts;
  const reads = await prisma.conversationParticipant.findMany({
    where: { tenantId, userId, conversationId: { in: conversations.map((row) => row.id) } },
    select: { conversationId: true, lastReadAt: true },
  });
  const readAt = new Map(reads.map((row) => [row.conversationId, row.lastReadAt]));
  const stale = conversations.filter((row) => {
    const marker = readAt.get(row.id);
    return !marker || new Date(row.lastMessageAt) > new Date(marker);
  });
  if (stale.length === 0) return counts;
  const markers = stale.map((row) => readAt.get(row.id));
  const since = markers.some((marker) => !marker)
    ? null
    : new Date(Math.min(...markers.map((marker) => new Date(marker).getTime())));
  const messages = await prisma.conversationMessage.findMany({
    where: {
      tenantId,
      conversationId: { in: stale.map((row) => row.id) },
      senderId: { not: userId },
      ...(since ? { createdAt: { gt: since } } : {}),
    },
    select: { conversationId: true, createdAt: true },
    take: MAX_UNREAD_SCAN,
  });
  for (const message of messages) {
    const marker = readAt.get(message.conversationId);
    if (marker && new Date(message.createdAt) <= new Date(marker)) continue;
    counts.set(message.conversationId, (counts.get(message.conversationId) ?? 0) + 1);
  }
  return counts;
}

async function listVisible(prisma, tenantId, userId) {
  return prisma.conversation.findMany({
    where: visibleWhere(tenantId, userId),
    select: CONVERSATION_SELECT,
    orderBy: { lastMessageAt: "desc" },
    take: MAX_LIST,
  });
}

async function markRead(prisma, tenantId, conversationId, userId, at) {
  await prisma.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    update: { lastReadAt: at },
    create: { tenantId, conversationId, userId, lastReadAt: at },
  });
}

function groupsOf(conversation) {
  return conversation.groups
    .filter((row) => row.group && row.group.deletedAt == null)
    .map((row) => ({ id: row.groupId, name: row.group.name }));
}

function conversationTitle(conversation, names) {
  if (conversation.subject) return conversation.subject;
  const groups = groupsOf(conversation).map((group) => group.name);
  if (groups.length > 0) return groups.join(", ");
  return names.join(", ") || "Conversation";
}

async function notifyMembers(prisma, { tenantId, conversation, senderId, senderName, body, names }) {
  const members = await conversationMemberIds(prisma, tenantId, conversation);
  members.delete(senderId);
  if (members.size === 0) return;
  await notifyEvent(prisma, {
    tenantId,
    actorUserId: senderId,
    eventKey: "message.new",
    title: `New message: ${conversationTitle(conversation, names)}`.slice(0, 200),
    body: `${senderName}: ${preview(body)}`.slice(0, 300),
    linkPath: `${MESSAGES_LINK}?conversation=${encodeURIComponent(conversation.id)}`,
    directUserIds: [...members],
  });
}

async function namesById(prisma, tenantId, nameMap, userIds) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (ids.length === 0) return new Map();
  const users = await prisma.user.findMany({ where: { tenantId, id: { in: ids } }, select: { id: true, username: true } });
  return new Map(users.map((user) => [user.id, fullNameFor(nameMap, user.username)]));
}

export function register(app, prisma) {
  app.get("/api/messages/unread", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const userId = userIdOf(request);
      if (!userId || !(await hasPermission(prisma, request, VIEW_KEY))) {
        response.json({ ok: true, data: { unread: 0, conversations: 0 } });
        return;
      }
      const conversations = await prisma.conversation.findMany({
        where: visibleWhere(tenantId, userId),
        select: { id: true, lastMessageAt: true },
        orderBy: { lastMessageAt: "desc" },
        take: MAX_LIST,
      });
      const counts = await unreadCounts(prisma, tenantId, userId, conversations);
      let unread = 0;
      for (const count of counts.values()) unread += count;
      response.json({ ok: true, data: { unread, conversations: counts.size } });
    } catch (error) {
      sendError(response, error, "Could not load unread messages.");
    }
  });

  app.get("/api/messages/recipients", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, CREATE_KEY))) {
        forbidden(response, "You do not have access to create messages.");
        return;
      }
      const userId = userIdOf(request);
      const canSendGroup = await hasPermission(prisma, request, GROUP_KEY);
      const nameMap = await fullNameMap(prisma, tenantId);
      const [users, groups] = await Promise.all([
        prisma.user
          .findMany({ where: { tenantId }, select: { id: true, username: true, role: true }, orderBy: { username: "asc" } })
          .then((rows) => withoutHiddenSuperadmins(rows, request.auth?.role)),
        canSendGroup
          ? prisma.group.findMany({
              where: { tenantId, deletedAt: null },
              select: { id: true, name: true, _count: { select: { members: true } } },
              orderBy: { name: "asc" },
            })
          : Promise.resolve([]),
      ]);
      response.json({
        ok: true,
        data: {
          canSendGroup,
          groups: groups.map((group) => ({ id: group.id, name: group.name, memberCount: group._count?.members ?? 0 })),
          people: users
            .filter((user) => user.id !== userId)
            .map((user) => ({ userId: user.id, fullName: fullNameFor(nameMap, user.username) }))
            .sort((left, right) => left.fullName.localeCompare(right.fullName, undefined, { sensitivity: "base" })),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load who you can message.");
    }
  });

  app.get("/api/messages/conversations", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, VIEW_KEY))) {
        forbidden(response, "You do not have access to messages.");
        return;
      }
      const userId = userIdOf(request);
      const conversations = await listVisible(prisma, tenantId, userId);
      if (conversations.length === 0) {
        response.json({ ok: true, data: { conversations: [] } });
        return;
      }
      const [counts, lastMessages, nameMap] = await Promise.all([
        unreadCounts(prisma, tenantId, userId, conversations),
        prisma.conversationMessage.findMany({
          where: {
            tenantId,
            OR: conversations.map((row) => ({ conversationId: row.id, createdAt: row.lastMessageAt })),
          },
          select: { conversationId: true, senderId: true, body: true },
        }),
        fullNameMap(prisma, tenantId),
      ]);
      const lastByConversation = new Map(lastMessages.map((row) => [row.conversationId, row]));
      const names = await namesById(prisma, tenantId, nameMap, [
        ...conversations.flatMap((row) => [row.createdById, ...row.participants.map((entry) => entry.userId)]),
        ...lastMessages.map((row) => row.senderId),
      ]);
      const data = conversations.map((row) => {
        const isGroup = row.groups.length > 0;
        const people = isGroup
          ? []
          : row.participants
              .map((entry) => entry.userId)
              .filter((id) => id !== userId)
              .map((id) => ({ userId: id, fullName: names.get(id) ?? "" }));
        const last = lastByConversation.get(row.id);
        return {
          id: row.id,
          subject: row.subject,
          kind: isGroup ? "groups" : "people",
          title: conversationTitle(row, people.map((person) => person.fullName)),
          groups: groupsOf(row),
          people,
          createdByName: names.get(row.createdById) ?? "",
          lastMessageAt: new Date(row.lastMessageAt).toISOString(),
          lastMessage: last
            ? { senderName: last.senderId === userId ? "You" : names.get(last.senderId) ?? "", body: preview(last.body) }
            : null,
          unread: counts.get(row.id) ?? 0,
        };
      });
      response.json({ ok: true, data: { conversations: data } });
    } catch (error) {
      sendError(response, error, "Could not load messages.");
    }
  });

  app.post("/api/messages/conversations", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, CREATE_KEY))) {
        forbidden(response, "You do not have access to create messages.");
        return;
      }
      const userId = userIdOf(request);
      if (!userId) {
        forbidden(response, "Sign in again, then try again.");
        return;
      }
      const source = request.body && typeof request.body === "object" ? request.body : {};
      const subject = text(source.subject, MAX_SUBJECT);
      const body = readBody(source.body);
      const groupIds = idList(source.groupIds);
      const userIds = idList(source.userIds).filter((id) => id !== userId);
      if (groupIds.length > 0 && userIds.length > 0) {
        throw new PublicError("Send to groups or to people, not both.");
      }
      if (groupIds.length === 0 && userIds.length === 0) {
        throw new PublicError("Choose at least one group or person.");
      }
      if (groupIds.length > 0) {
        if (!(await hasPermission(prisma, request, GROUP_KEY))) {
          forbidden(response, "You do not have permission to message groups.");
          return;
        }
        const found = await prisma.group.findMany({
          where: { tenantId, deletedAt: null, id: { in: groupIds } },
          select: { id: true },
        });
        if (found.length !== groupIds.length) throw new PublicError("One of those groups was not found.");
      } else {
        const found = await prisma.user.findMany({ where: { tenantId, id: { in: userIds } }, select: { id: true } });
        if (found.length !== userIds.length) throw new PublicError("One of those people was not found in this department.");
      }

      const now = new Date();
      const created = await prisma.$transaction(async (tx) => {
        const conversation = await tx.conversation.create({
          data: { tenantId, subject, createdById: userId, lastMessageAt: now, createdAt: now },
          select: { id: true },
        });
        if (groupIds.length > 0) {
          await tx.conversationGroup.createMany({
            data: groupIds.map((groupId) => ({ tenantId, conversationId: conversation.id, groupId })),
          });
        }
        await tx.conversationParticipant.createMany({
          data: [
            { tenantId, conversationId: conversation.id, userId, lastReadAt: now },
            ...userIds.map((id) => ({ tenantId, conversationId: conversation.id, userId: id })),
          ],
        });
        await tx.conversationMessage.create({
          data: { tenantId, conversationId: conversation.id, senderId: userId, body, createdAt: now },
        });
        return conversation;
      });

      const conversation = await findVisible(prisma, tenantId, userId, created.id);
      if (conversation) {
        const nameMap = await fullNameMap(prisma, tenantId);
        const names = await namesById(prisma, tenantId, nameMap, [userId, ...userIds]);
        await notifyMembers(prisma, {
          tenantId,
          conversation,
          senderId: userId,
          senderName: names.get(userId) ?? "",
          body,
          names: userIds.map((id) => names.get(id) ?? ""),
        });
      }
      response.status(201).json({ ok: true, data: { id: created.id } });
    } catch (error) {
      sendError(response, error, "Could not send the message.");
    }
  });

  app.get("/api/messages/conversations/:conversationId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, VIEW_KEY))) {
        forbidden(response, "You do not have access to messages.");
        return;
      }
      const userId = userIdOf(request);
      const conversation = await findVisible(prisma, tenantId, userId, request.params.conversationId);
      if (!conversation) {
        response.status(404).json({ ok: false, message: "That conversation was not found." });
        return;
      }
      const [recent, memberIds, nameMap] = await Promise.all([
        prisma.conversationMessage.findMany({
          where: { tenantId, conversationId: conversation.id },
          select: { id: true, senderId: true, body: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: MAX_THREAD,
        }),
        conversationMemberIds(prisma, tenantId, conversation),
        fullNameMap(prisma, tenantId),
      ]);
      const messages = [...recent].reverse();
      const names = await namesById(prisma, tenantId, nameMap, [...memberIds, ...messages.map((row) => row.senderId)]);
      const isGroup = conversation.groups.length > 0;
      const people = [...memberIds]
        .map((id) => ({ userId: id, fullName: names.get(id) ?? "" }))
        .filter((person) => person.fullName)
        .sort((left, right) => left.fullName.localeCompare(right.fullName, undefined, { sensitivity: "base" }));
      response.json({
        ok: true,
        data: {
          id: conversation.id,
          subject: conversation.subject,
          kind: isGroup ? "groups" : "people",
          title: conversationTitle(
            conversation,
            people.filter((person) => person.userId !== userId).map((person) => person.fullName),
          ),
          groups: groupsOf(conversation),
          members: people,
          messages: messages.map((row) => ({
            id: row.id,
            senderName: names.get(row.senderId) ?? "Former member",
            body: row.body,
            createdAt: new Date(row.createdAt).toISOString(),
            mine: row.senderId === userId,
          })),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load this conversation.");
    }
  });

  app.post("/api/messages/conversations/:conversationId/messages", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, VIEW_KEY))) {
        forbidden(response, "You do not have access to messages.");
        return;
      }
      const userId = userIdOf(request);
      const conversation = await findVisible(prisma, tenantId, userId, request.params.conversationId);
      if (!conversation) {
        response.status(404).json({ ok: false, message: "That conversation was not found." });
        return;
      }
      const body = readBody(request.body?.body);
      const now = new Date();
      const message = await prisma.$transaction(async (tx) => {
        const row = await tx.conversationMessage.create({
          data: { tenantId, conversationId: conversation.id, senderId: userId, body, createdAt: now },
          select: { id: true },
        });
        await tx.conversation.updateMany({
          where: { id: conversation.id, tenantId },
          data: { lastMessageAt: now },
        });
        await markRead(tx, tenantId, conversation.id, userId, now);
        return row;
      });
      const nameMap = await fullNameMap(prisma, tenantId);
      const participantIds = conversation.groups.length > 0 ? [] : conversation.participants.map((row) => row.userId);
      const names = await namesById(prisma, tenantId, nameMap, [userId, ...participantIds]);
      await notifyMembers(prisma, {
        tenantId,
        conversation,
        senderId: userId,
        senderName: names.get(userId) ?? "",
        body,
        names: participantIds.filter((id) => id !== userId).map((id) => names.get(id) ?? ""),
      });
      response.status(201).json({ ok: true, data: { id: message.id } });
    } catch (error) {
      sendError(response, error, "Could not send the reply.");
    }
  });

  app.post("/api/messages/conversations/:conversationId/read", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, VIEW_KEY))) {
        forbidden(response, "You do not have access to messages.");
        return;
      }
      const userId = userIdOf(request);
      const conversation = await findVisible(prisma, tenantId, userId, request.params.conversationId);
      if (!conversation) {
        response.status(404).json({ ok: false, message: "That conversation was not found." });
        return;
      }
      await markRead(prisma, tenantId, conversation.id, userId, new Date());
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not mark this conversation read.");
    }
  });
}
