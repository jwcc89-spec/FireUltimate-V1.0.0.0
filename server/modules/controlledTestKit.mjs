/** Shared in-memory stand-in for the controlled-substance and sealed-kit route tests. Not a test file itself. */
import bcrypt from "bcryptjs";
import express from "express";
import { register as registerChecklists } from "./checklists.mjs";
import { register as registerControlled } from "./controlled.mjs";
import { register as registerKitSeals } from "./kitSeals.mjs";

/** In-memory stand-in for the Prisma calls the controlled-substance routes make. */
export function createFakePrisma() {
  const tables = {
    kit: [],
    controlledDrug: [],
    controlledLot: [],
    controlledEvent: [],
    controlledEventLine: [],
    controlledSignature: [],
    controlledSettings: [],
    user: [],
    personnelDetails: [],
    group: [],
    groupMember: [],
    accessGrant: [],
    notificationRule: [],
    accountAudit: [],
    checklistSubmission: [],
    notification: [],
  };
  let nextId = 1;
  const unique = {
    controlledDrug: ["tenantId", "name", "concentration"],
    controlledLot: ["tenantId", "drugId", "lotNumber"],
    controlledEvent: ["tenantId", "eventNumber"],
  };
  const fieldMatches = (row, key, expected) => {
    if (expected === null) return row[key] == null;
    if (expected && typeof expected === "object" && !(expected instanceof Date)) {
      if ("startsWith" in expected) return String(row[key] ?? "").startsWith(expected.startsWith);
      if ("in" in expected) return expected.in.includes(row[key]);
      if ("not" in expected) return row[key] !== expected.not;
      return true;
    }
    return row[key] === expected;
  };
  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, expected]) => {
      if (key === "OR") return expected.some((option) => matches(row, option));
      return fieldMatches(row, key, expected);
    });
  const defaults = {
    controlledDrug: { active: true, sortOrder: 0, concentration: "", unit: "vial", deaSchedule: "II" },
    controlledLot: { active: true },
    controlledEvent: { toKitId: "", tagNumber: "", tagColor: "", flagged: false, reversesEventId: null, detailsJson: {} },
    controlledEventLine: { lotId: null, quantity: 0, expected: null, counted: null },
    controlledSignature: { method: "pin", emsLevel: "", signedAt: new Date() },
  };
  const insert = (name, data) => {
    const keys = unique[name];
    if (keys && tables[name].some((row) => keys.every((key) => row[key] === data[key]))) {
      throw Object.assign(new Error("unique"), { code: "P2002" });
    }
    const now = new Date(Date.now() + nextId);
    const row = { id: `id${nextId++}`, createdAt: now, updatedAt: now, ...defaults[name], ...data };
    if (name === "kit" && !("deletedAt" in data)) row.deletedAt = null;
    tables[name].push(row);
    return row;
  };
  const model = (name) => ({
    findMany: async ({ where } = {}) => tables[name].filter((row) => matches(row, where)),
    findFirst: async ({ where } = {}) => tables[name].find((row) => matches(row, where)) ?? null,
    count: async ({ where } = {}) => tables[name].filter((row) => matches(row, where)).length,
    create: async ({ data }) => insert(name, data),
    createMany: async ({ data }) => {
      for (const entry of data) insert(name, entry);
      return { count: data.length };
    },
    updateMany: async ({ where, data }) => {
      const rows = tables[name].filter((row) => matches(row, where));
      for (const row of rows) Object.assign(row, data, { updatedAt: new Date() });
      return { count: rows.length };
    },
  });
  const prisma = { tables, rolePermission: { findUnique: async () => null } };
  for (const name of Object.keys(tables)) prisma[name] = model(name);
  prisma.$transaction = async (work) => work(prisma);
  return prisma;
}

export async function startServer() {
  const prisma = createFakePrisma();
  const pinHash = await bcrypt.hash("2468", 4);
  const people = [
    ["alice", "tenantA", "admin", "9925007"],
    ["bob", "tenantA", "user", "9925005"],
    ["cara", "tenantA", "user", "9925007"],
    ["dan", "tenantB", "admin", "9925007"],
    ["erin", "tenantB", "user", "9925007"],
  ];
  for (const [id, tenantId, role, emsLevel] of people) {
    prisma.tables.user.push({ id, tenantId, username: id, role, pinHash, pinFailedAttempts: 0, pinLockedUntil: null });
    prisma.tables.personnelDetails.push({ id: `pd-${id}`, tenantId, userId: id, firstName: id.toUpperCase(), lastName: "Medic", emsLevel });
  }
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    request.tenant = { id: request.get("x-tenant"), slug: request.get("x-tenant") };
    request.auth = { userId: request.get("x-user"), username: request.get("x-user"), role: request.get("x-role") };
    next();
  });
  registerChecklists(app, prisma);
  registerControlled(app, prisma);
  registerKitSeals(app, prisma);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { tenant = "tenantA", user = "alice", role = "admin", body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-tenant": tenant, "x-user": user, "x-role": role },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, json: await response.json().catch(() => null) };
  };
  return { prisma, call, close: () => new Promise((resolve) => server.close(resolve)) };
}

