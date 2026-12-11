import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { ACCESS_CATALOG_BY_KEY } from "../auth/accessCatalog.mjs";
import { NOTIFICATION_EVENT_BY_KEY } from "../notifications/events.mjs";
import { register } from "./messages.mjs";

const time = (value) => new Date(value).getTime();

function createFakePrisma(seed) {
  const tables = {
    users: [],
    groups: [],
    groupMembers: [],
    conversations: [],
    conversationGroups: [],
    conversationParticipants: [],
    conversationMessages: [],
    notifications: [],
    ...seed,
  };
  let nextId = 1;
  const next = (prefix) => `${prefix}${nextId++}`;
  const activeGroup = (groupId) => tables.groups.find((group) => group.id === groupId && group.deletedAt == null);

  const isMember = (groupId, filter) =>
    tables.groupMembers.some(
      (member) => member.groupId === groupId && member.tenantId === filter.tenantId && member.userId === filter.userId,
    );

  function matchesConversation(row, where) {
    if (where.tenantId && row.tenantId !== where.tenantId) return false;
    if (where.id && row.id !== where.id) return false;
    if (where.deletedAt === null && row.deletedAt != null) return false;
    if (where.createdById && row.createdById !== where.createdById) return false;
    const groups = tables.conversationGroups.filter((entry) => entry.conversationId === row.id);
    if (where.groups?.none && groups.length > 0) return false;
    if (where.groups?.some) {
      const filter = where.groups.some;
      const ok = groups.some((entry) => {
        if (entry.tenantId !== filter.tenantId) return false;
        const group = activeGroup(entry.groupId);
        if (!group || group.tenantId !== filter.group.tenantId) return false;
        return isMember(group.id, filter.group.members.some);
      });
      if (!ok) return false;
    }
    if (where.participants?.some) {
      const filter = where.participants.some;
      const ok = tables.conversationParticipants.some(
        (entry) => entry.conversationId === row.id && entry.tenantId === filter.tenantId && entry.userId === filter.userId,
      );
      if (!ok) return false;
    }
    if (where.OR && !where.OR.some((branch) => matchesConversation(row, branch))) return false;
    return true;
  }

  function hydrateConversation(row, select) {
    const out = {};
    for (const key of Object.keys(select)) {
      if (key === "groups") {
        out.groups = tables.conversationGroups
          .filter((entry) => entry.conversationId === row.id)
          .map((entry) => {
            const group = tables.groups.find((candidate) => candidate.id === entry.groupId);
            return { groupId: entry.groupId, group: { name: group?.name ?? "", deletedAt: group?.deletedAt ?? null } };
          });
      } else if (key === "participants") {
        out.participants = tables.conversationParticipants
          .filter((entry) => entry.conversationId === row.id)
          .map((entry) => ({ userId: entry.userId }));
      } else {
        out[key] = row[key];
      }
    }
    return out;
  }

  function matchesMessage(row, where) {
    if (where.tenantId && row.tenantId !== where.tenantId) return false;
    if (typeof where.conversationId === "string" && row.conversationId !== where.conversationId) return false;
    if (where.conversationId?.in && !where.conversationId.in.includes(row.conversationId)) return false;
    if (where.senderId?.not && row.senderId === where.senderId.not) return false;
    if (where.createdAt?.gt && !(time(row.createdAt) > time(where.createdAt.gt))) return false;
    if (where.createdAt instanceof Date && time(row.createdAt) !== time(where.createdAt)) return false;
    if (where.OR && !where.OR.some((branch) => matchesMessage(row, branch))) return false;
    return true;
  }

  const prisma = {
    tables,
    async $transaction(work) {
      return work(prisma);
    },
    departmentDetails: { findUnique: async () => null },
    user: {
      async findMany({ where = {}, select } = {}) {
        return tables.users
          .filter((row) => (!where.tenantId || row.tenantId === where.tenantId) && (!where.id?.in || where.id.in.includes(row.id)))
          .map((row) => (select ? Object.fromEntries(Object.keys(select).map((key) => [key, row[key]])) : { ...row }));
      },
    },
    group: {
      async findMany({ where = {} } = {}) {
        return tables.groups
          .filter(
            (row) =>
              row.tenantId === where.tenantId &&
              (where.deletedAt !== null || row.deletedAt == null) &&
              (!where.id?.in || where.id.in.includes(row.id)),
          )
          .map((row) => ({
            id: row.id,
            name: row.name,
            _count: { members: tables.groupMembers.filter((member) => member.groupId === row.id).length },
          }));
      },
    },
    groupMember: {
      async findMany({ where = {} } = {}) {
        return tables.groupMembers
          .filter(
            (row) =>
              row.tenantId === where.tenantId &&
              (!where.groupId?.in || where.groupId.in.includes(row.groupId)) &&
              (!where.group || Boolean(activeGroup(row.groupId))),
          )
          .map((row) => ({ userId: row.userId, groupId: row.groupId }));
      },
    },
    conversation: {
      async findMany({ where, select, take }) {
        const rows = tables.conversations
          .filter((row) => matchesConversation(row, where))
          .sort((left, right) => time(right.lastMessageAt) - time(left.lastMessageAt));
        return rows.slice(0, take ?? rows.length).map((row) => hydrateConversation(row, select));
      },
      async findFirst({ where, select }) {
        const row = tables.conversations.find((entry) => matchesConversation(entry, where));
        return row ? hydrateConversation(row, select) : null;
      },
      async create({ data }) {
        const row = { id: next("conv_"), deletedAt: null, ...data };
        tables.conversations.push(row);
        return { id: row.id };
      },
      async updateMany({ where, data }) {
        const rows = tables.conversations.filter((row) => row.id === where.id && row.tenantId === where.tenantId);
        for (const row of rows) Object.assign(row, data);
        return { count: rows.length };
      },
    },
    conversationGroup: {
      async createMany({ data }) {
        for (const row of data) tables.conversationGroups.push({ id: next("cg_"), ...row });
      },
    },
    conversationParticipant: {
      async createMany({ data }) {
        for (const row of data) tables.conversationParticipants.push({ id: next("cp_"), lastReadAt: null, ...row });
      },
      async findMany({ where }) {
        return tables.conversationParticipants
          .filter(
            (row) => row.tenantId === where.tenantId && row.userId === where.userId && where.conversationId.in.includes(row.conversationId),
          )
          .map((row) => ({ conversationId: row.conversationId, lastReadAt: row.lastReadAt }));
      },
      async upsert({ where, update, create }) {
        const key = where.conversationId_userId;
        const row = tables.conversationParticipants.find(
          (entry) => entry.conversationId === key.conversationId && entry.userId === key.userId,
        );
        if (row) Object.assign(row, update);
        else tables.conversationParticipants.push({ id: next("cp_"), ...create });
      },
    },
    conversationMessage: {
      async create({ data }) {
        const row = { id: next("msg_"), ...data };
        tables.conversationMessages.push(row);
        return { id: row.id };
      },
      async findMany({ where, orderBy, take }) {
        let rows = tables.conversationMessages.filter((row) => matchesMessage(row, where));
        if (orderBy?.createdAt === "desc") rows = [...rows].sort((left, right) => time(right.createdAt) - time(left.createdAt));
        return rows.slice(0, take ?? rows.length).map((row) => ({ ...row }));
      },
    },
    // Just enough for notifyEvent (no rule saved, nobody overridden, no email or text set up).
    notificationRule: { findFirst: async () => null },
    rolePermission: { findUnique: async () => null },
    accessGrant: { findMany: async () => [] },
    notificationPreference: { findMany: async () => [] },
    personnelDetails: { findMany: async () => [] },
    notificationSettings: { findUnique: async () => null },
    tenantMessagingSettings: { findUnique: async () => null },
    notification: {
      async createMany({ data }) {
        tables.notifications.push(...data);
      },
    },
    outboundMessage: { createMany: async () => undefined },
  };
  return prisma;
}

const USERS = [
  { id: "u_sub", tenantId: "tenantA", username: "sub", role: "subadmin" },
  { id: "u_tim", tenantId: "tenantA", username: "tim", role: "user" },
  { id: "u_amy", tenantId: "tenantA", username: "amy", role: "user" },
  { id: "u_bob", tenantId: "tenantA", username: "bob", role: "user" },
  { id: "u_zed", tenantId: "tenantB", username: "zed", role: "subadmin" },
];

function seed() {
  return {
    users: USERS.map((user) => ({ ...user })),
    groups: [
      { id: "g_maint", tenantId: "tenantA", name: "Maintenance", deletedAt: null },
      { id: "g_other", tenantId: "tenantB", name: "Other", deletedAt: null },
    ],
    groupMembers: [
      { tenantId: "tenantA", groupId: "g_maint", userId: "u_tim" },
      { tenantId: "tenantA", groupId: "g_maint", userId: "u_amy" },
    ],
  };
}

async function startServer() {
  const prisma = createFakePrisma(seed());
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const userId = request.get("x-user-id");
    const user = USERS.find((entry) => entry.id === userId);
    request.tenant = { id: user.tenantId, slug: user.tenantId };
    request.auth = { userId, role: user.role, username: user.username };
    const subadmin = user.role !== "user";
    request.access = {
      tenantId: user.tenantId,
      userId,
      grants: {
        "page.viewMessages.view": true,
        "page.createMessage.view": true,
        "messages.send.group": subadmin,
      },
    };
    next();
  });
  register(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (userId, method, path, body) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-user-id": userId },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("messages.send.group is a subadmin key and message.new reaches conversation members only", () => {
  assert.equal(ACCESS_CATALOG_BY_KEY.get("messages.send.group")?.minimumRole, "subadmin");
  const event = NOTIFICATION_EVENT_BY_KEY.get("message.new");
  assert.equal(event.live, true);
  assert.equal(event.directOnly, true);
  assert.equal(event.defaultOn, true);
});

test("a subadmin starts a group conversation, a member replies, and every member sees both", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const created = await call("u_sub", "POST", "/api/messages/conversations", {
      subject: "Engine 1 pump",
      body: "Pump test Friday at 0800.",
      groupIds: ["g_maint"],
    });
    assert.equal(created.status, 201);
    const id = created.json.data.id;

    const timList = await call("u_tim", "GET", "/api/messages/conversations");
    assert.equal(timList.json.data.conversations.length, 1);
    assert.equal(timList.json.data.conversations[0].unread, 1);
    assert.equal((await call("u_tim", "GET", "/api/messages/unread")).json.data.unread, 1);

    assert.equal((await call("u_bob", "GET", `/api/messages/conversations/${id}`)).status, 404);
    assert.equal((await call("u_bob", "GET", "/api/messages/conversations")).json.data.conversations.length, 0);

    await new Promise((resolve) => setTimeout(resolve, 5));
    const reply = await call("u_tim", "POST", `/api/messages/conversations/${id}/messages`, { body: "I will be there." });
    assert.equal(reply.status, 201);

    for (const userId of ["u_sub", "u_tim", "u_amy"]) {
      const thread = await call(userId, "GET", `/api/messages/conversations/${id}`);
      assert.equal(thread.status, 200);
      assert.deepEqual(
        thread.json.data.messages.map((message) => message.body),
        ["Pump test Friday at 0800.", "I will be there."],
      );
    }
    assert.equal((await call("u_sub", "GET", "/api/messages/unread")).json.data.unread, 1);
    await call("u_sub", "POST", `/api/messages/conversations/${id}/read`);
    assert.equal((await call("u_sub", "GET", "/api/messages/unread")).json.data.unread, 0);

    const alerts = prisma.tables.notifications.filter((row) => row.eventKey === "message.new");
    const firstRecipients = alerts.filter((row) => row.body.includes("Pump test")).map((row) => row.userId).sort();
    assert.deepEqual(firstRecipients, ["u_amy", "u_tim"]);
    const replyRecipients = alerts.filter((row) => row.body.includes("I will be there")).map((row) => row.userId).sort();
    assert.deepEqual(replyRecipients, ["u_amy", "u_sub"]);
    assert.ok(alerts.every((row) => row.linkPath === `/messaging/view-messages?conversation=${id}`));
  } finally {
    await close();
  }
});

test("group conversations follow live membership", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const created = await call("u_sub", "POST", "/api/messages/conversations", { body: "Hello", groupIds: ["g_maint"] });
    const id = created.json.data.id;
    await call("u_tim", "POST", `/api/messages/conversations/${id}/read`);

    prisma.tables.groupMembers.push({ tenantId: "tenantA", groupId: "g_maint", userId: "u_bob" });
    prisma.tables.groupMembers = prisma.tables.groupMembers.filter((row) => row.userId !== "u_tim");

    assert.equal((await call("u_bob", "GET", `/api/messages/conversations/${id}`)).status, 200);
    assert.equal((await call("u_tim", "GET", `/api/messages/conversations/${id}`)).status, 404);
    assert.equal((await call("u_tim", "POST", `/api/messages/conversations/${id}/messages`, { body: "x" })).status, 404);
  } finally {
    await close();
  }
});

test("members without messages.send.group can message people but not groups", async () => {
  const { call, close } = await startServer();
  try {
    const recipients = await call("u_tim", "GET", "/api/messages/recipients");
    assert.equal(recipients.json.data.canSendGroup, false);
    assert.deepEqual(recipients.json.data.groups, []);
    assert.ok(!recipients.json.data.people.some((person) => person.userId === "u_tim"));
    assert.ok(!recipients.json.data.people.some((person) => person.userId === "u_zed"));

    const blocked = await call("u_tim", "POST", "/api/messages/conversations", { body: "Hi", groupIds: ["g_maint"] });
    assert.equal(blocked.status, 403);

    const direct = await call("u_tim", "POST", "/api/messages/conversations", { body: "Hi Amy", userIds: ["u_amy"] });
    assert.equal(direct.status, 201);
    const id = direct.json.data.id;
    assert.equal((await call("u_amy", "GET", `/api/messages/conversations/${id}`)).status, 200);
    assert.equal((await call("u_bob", "GET", `/api/messages/conversations/${id}`)).status, 404);
    assert.equal((await call("u_sub", "GET", `/api/messages/conversations/${id}`)).status, 404);
  } finally {
    await close();
  }
});

test("conversations stay inside one department", async () => {
  const { call, close } = await startServer();
  try {
    const otherGroup = await call("u_sub", "POST", "/api/messages/conversations", { body: "Hi", groupIds: ["g_other"] });
    assert.equal(otherGroup.status, 400);
    const otherPerson = await call("u_sub", "POST", "/api/messages/conversations", { body: "Hi", userIds: ["u_zed"] });
    assert.equal(otherPerson.status, 400);

    const created = await call("u_sub", "POST", "/api/messages/conversations", { body: "Hi", groupIds: ["g_maint"] });
    const id = created.json.data.id;
    assert.equal((await call("u_zed", "GET", `/api/messages/conversations/${id}`)).status, 404);
    assert.equal((await call("u_zed", "GET", "/api/messages/conversations")).json.data.conversations.length, 0);
    assert.equal((await call("u_zed", "POST", `/api/messages/conversations/${id}/messages`, { body: "x" })).status, 404);
  } finally {
    await close();
  }
});

test("a new conversation needs a message and either groups or people", async () => {
  const { call, close } = await startServer();
  try {
    assert.equal((await call("u_sub", "POST", "/api/messages/conversations", { body: "  ", userIds: ["u_tim"] })).status, 400);
    assert.equal((await call("u_sub", "POST", "/api/messages/conversations", { body: "Hi" })).status, 400);
    assert.equal((await call("u_sub", "POST", "/api/messages/conversations", { body: "Hi", userIds: ["u_sub"] })).status, 400);
    const both = await call("u_sub", "POST", "/api/messages/conversations", {
      body: "Hi",
      groupIds: ["g_maint"],
      userIds: ["u_bob"],
    });
    assert.equal(both.status, 400);
  } finally {
    await close();
  }
});
