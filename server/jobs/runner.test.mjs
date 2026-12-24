import assert from "node:assert/strict";
import test from "node:test";
import { JOBS, runDueJobsOnce, slotStart } from "./runner.mjs";

function fakePrisma({ tenants = [], missingTable = false } = {}) {
  const rows = [];
  let nextId = 1;
  const prisma = {
    rows,
    tenant: {
      findMany: async ({ where }) => tenants.filter((tenant) => !where.status.notIn.includes(tenant.status)),
    },
    jobRun: {
      create: async ({ data }) => {
        if (missingTable) throw Object.assign(new Error("missing table"), { code: "P2021" });
        const clash = rows.find(
          (row) =>
            row.jobKey === data.jobKey &&
            row.tenantId === data.tenantId &&
            row.scheduledFor.getTime() === data.scheduledFor.getTime(),
        );
        if (clash) throw Object.assign(new Error("unique"), { code: "P2002" });
        const row = { id: `run-${nextId++}`, resultText: "", errorText: "", ...data };
        rows.push(row);
        return { id: row.id };
      },
      update: async ({ where, data }) => Object.assign(rows.find((row) => row.id === where.id), data),
      deleteMany: async ({ where }) => {
        const before = rows.length;
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          if (rows[i].scheduledFor < where.scheduledFor.lt) rows.splice(i, 1);
        }
        return { count: before - rows.length };
      },
    },
  };
  return prisma;
}

const job = (key, run, extra = {}) => ({ key, everyMinutes: 60, perTenant: false, run, ...extra });

test("slots line up on the hour", () => {
  assert.equal(slotStart(60, new Date("2026-12-24T14:37:12Z")).toISOString(), "2026-12-24T14:00:00.000Z");
  assert.equal(slotStart(24 * 60, new Date("2026-12-24T14:37:12Z")).toISOString(), "2026-12-24T00:00:00.000Z");
});

test("a slot runs once even when two server copies tick", async () => {
  const prisma = fakePrisma();
  let calls = 0;
  const jobs = [job("pmDueScan", async () => { calls += 1; return "alerts sent: 0"; })];
  const now = new Date("2026-12-24T14:05:00Z");
  await runDueJobsOnce(prisma, { now, jobs });
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:06:00Z"), jobs });
  assert.equal(calls, 1);
  assert.equal(prisma.rows.length, 1);
  assert.equal(prisma.rows[0].status, "ok");
  assert.equal(prisma.rows[0].tenantId, "");

  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T15:00:30Z"), jobs });
  assert.equal(calls, 2);
});

test("one server copy does not retry a slot it already handled", async () => {
  const prisma = fakePrisma();
  let creates = 0;
  const create = prisma.jobRun.create;
  prisma.jobRun.create = async (args) => { creates += 1; return create(args); };
  const handledSlots = new Map();
  const jobs = [job("pmDueScan", async () => "ok")];
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:05:00Z"), jobs, handledSlots });
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:06:00Z"), jobs, handledSlots });
  assert.equal(creates, 1);
});

test("failed jobs are logged and do not stop other jobs", async () => {
  const prisma = fakePrisma();
  const jobs = [
    job("broken", async () => { throw new Error("boom"); }),
    job("fine", async () => "ok"),
  ];
  const results = await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:05:00Z"), jobs });
  assert.deepEqual(results.map((row) => row.outcome), ["failed", "ok"]);
  assert.equal(prisma.rows.find((row) => row.jobKey === "broken").errorText, "boom");
});

test("the heartbeat runs once per active staging department", async () => {
  const prisma = fakePrisma({
    tenants: [
      { id: "t-staging", status: "active", domains: [{ hostname: "cifpdil.staging.fireultimate.app" }] },
      { id: "t-prod", status: "active", domains: [{ hostname: "cifpdil.fireultimate.app" }] },
      { id: "t-off", status: "archived", domains: [{ hostname: "old.staging.fireultimate.app" }] },
    ],
  });
  const heartbeat = JOBS.find((entry) => entry.key === "heartbeat");
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:05:00Z"), jobs: [heartbeat] });
  assert.deepEqual(prisma.rows.map((row) => row.tenantId), ["t-staging"]);
});

test("cleanup deletes runs older than 90 days", async () => {
  const prisma = fakePrisma();
  prisma.rows.push(
    { id: "old", jobKey: "heartbeat", tenantId: "t", scheduledFor: new Date("2026-09-01T00:00:00Z") },
    { id: "new", jobKey: "heartbeat", tenantId: "t", scheduledFor: new Date("2026-12-20T00:00:00Z") },
  );
  const cleanup = JOBS.find((entry) => entry.key === "jobRunCleanup");
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:05:00Z"), jobs: [cleanup] });
  assert.deepEqual(prisma.rows.map((row) => row.id).sort(), ["new", "run-1"]);
});

test("before the JobRun table exists, the PM scan still runs once per slot and other jobs wait", async () => {
  const prisma = fakePrisma({ missingTable: true });
  let pmCalls = 0;
  let otherCalls = 0;
  const handledSlots = new Map();
  const jobs = [
    job("pmDueScan", async () => { pmCalls += 1; return ""; }),
    job("other", async () => { otherCalls += 1; return ""; }),
  ];
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:05:00Z"), jobs, handledSlots });
  await runDueJobsOnce(prisma, { now: new Date("2026-12-24T14:06:00Z"), jobs, handledSlots });
  assert.equal(pmCalls, 1);
  assert.equal(otherCalls, 0);
});
