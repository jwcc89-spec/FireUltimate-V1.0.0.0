/**
 * Scheduled background jobs, run inside the web service (Shared foundations 8.1).
 * Each run claims a JobRun row whose (jobKey, tenantId, scheduledFor) is unique, so a time slot runs once
 * even when two server copies are up. Jobs must be safe to run twice. Result text is a short summary only:
 * no report text or personal data.
 */
import { scanKitExpirations } from "../notifications/kitExpirationScan.mjs";
import { scanPmDue } from "../notifications/pmDueScan.mjs";
import { scanSupplyAlerts } from "../notifications/supplyAlertScan.mjs";
import { scanPpeDue } from "../modules/ppe.mjs";
import { scanQualificationExpiry } from "../qualifications/expiryScan.mjs";

const MINUTE_MS = 60_000;
const KEEP_DAYS = 90;
const STAGING_HOST_SUFFIX = ".staging.fireultimate.app";
const INACTIVE_TENANT_STATUSES = ["suspended", "archived"];

export const JOBS = [
  // --- Lane A additions ---
  {
    key: "qualificationExpiryScan",
    everyMinutes: 24 * 60,
    perTenant: true,
    async run(prisma, { now, tenantId }) {
      const { sent } = await scanQualificationExpiry(prisma, { tenantId, now });
      return `alerts sent: ${sent}`;
    },
  },

  {
    key: "pmDueScan",
    everyMinutes: 60,
    perTenant: false,
    async run(prisma, { now }) {
      const { sent } = await scanPmDue(prisma, { now });
      return `alerts sent: ${sent}`;
    },
  },
  {
    key: "kitExpirationScan",
    everyMinutes: 60,
    perTenant: false,
    async run(prisma, { now }) {
      const { sent } = await scanKitExpirations(prisma, { now });
      return `alerts sent: ${sent}`;
    },
  },
  // --- Lane B additions ---

  {
    key: "heartbeat",
    everyMinutes: 60,
    perTenant: true,
    /** Proves the runner on staging: one ok row per staging department per hour. */
    tenantFilter: (tenant) => tenant.domains.some((domain) => domain.hostname.endsWith(STAGING_HOST_SUFFIX)),
    async run() {
      return "ok";
    },
  },
  {
    key: "jobRunCleanup",
    everyMinutes: 24 * 60,
    perTenant: false,
    async run(prisma, { now }) {
      const { count } = await prisma.jobRun.deleteMany({
        where: { scheduledFor: { lt: new Date(now.getTime() - KEEP_DAYS * 24 * 60 * MINUTE_MS) } },
      });
      return `deleted: ${count}`;
    },
  },

  // --- Lane C additions ---
  {
    key: "supplyAlertScan",
    everyMinutes: 60,
    perTenant: false,
    async run(prisma, { now }) {
      const { sent } = await scanSupplyAlerts(prisma, { now });
      return `alerts sent: ${sent}`;
    },
  },
  {
    key: "ppeDueScan",
    everyMinutes: 60,
    perTenant: false,
    async run(prisma, { now }) {
      const { sent } = await scanPpeDue(prisma, { now });
      return `alerts sent: ${sent}`;
    },
  },
];

/** Start of the time slot that `now` falls in, counted from midnight UTC on Jan 1, 1970. */
export function slotStart(everyMinutes, now) {
  const size = everyMinutes * MINUTE_MS;
  return new Date(Math.floor(now.getTime() / size) * size);
}

function isUniqueConflict(error) {
  return error?.code === "P2002";
}

function isMissingTable(error) {
  return error?.code === "P2021";
}

async function claimSlot(prisma, jobKey, tenantId, scheduledFor) {
  try {
    const row = await prisma.jobRun.create({
      data: { jobKey, tenantId, scheduledFor, status: "running" },
      select: { id: true },
    });
    return { state: "claimed", id: row.id };
  } catch (error) {
    if (isUniqueConflict(error)) return { state: "taken" };
    if (isMissingTable(error)) return { state: "noTable" };
    throw error;
  }
}

async function finish(prisma, id, data) {
  await prisma.jobRun.update({ where: { id }, data: { ...data, finishedAt: new Date() } });
}

async function runOne(prisma, job, tenantId, now, handledSlots) {
  const scheduledFor = slotStart(job.everyMinutes, now);
  const slotKey = `${job.key}|${tenantId}`;
  if (handledSlots.get(slotKey) === scheduledFor.getTime()) return "handled";
  const claim = await claimSlot(prisma, job.key, tenantId, scheduledFor);
  handledSlots.set(slotKey, scheduledFor.getTime());
  if (claim.state === "taken") return "taken";
  if (claim.state === "noTable") {
    // Before the JobRun migration is applied, keep today's behavior: run the PM scan without a lock, skip the rest.
    if (job.key === "pmDueScan") await job.run(prisma, { now, tenantId });
    return "noTable";
  }
  try {
    const resultText = String((await job.run(prisma, { now, tenantId })) ?? "").slice(0, 300);
    await finish(prisma, claim.id, { status: "ok", resultText });
    return "ok";
  } catch (error) {
    await finish(prisma, claim.id, {
      status: "failed",
      errorText: String(error?.message ?? error ?? "Job failed.").slice(0, 300),
    }).catch(() => {});
    return "failed";
  }
}

async function tenantsFor(prisma, job) {
  const tenants = await prisma.tenant.findMany({
    where: { status: { notIn: INACTIVE_TENANT_STATUSES } },
    select: { id: true, domains: { select: { hostname: true } } },
  });
  return job.tenantFilter ? tenants.filter(job.tenantFilter) : tenants;
}

/** Runs every job whose current slot has not run yet. Never throws. */
export async function runDueJobsOnce(prisma, { now = new Date(), jobs = JOBS, handledSlots = new Map() } = {}) {
  const results = [];
  for (const job of jobs) {
    try {
      const tenantIds = job.perTenant ? (await tenantsFor(prisma, job)).map((tenant) => tenant.id) : [""];
      for (const tenantId of tenantIds) {
        results.push({ key: job.key, tenantId, outcome: await runOne(prisma, job, tenantId, now, handledSlots) });
      }
    } catch (error) {
      console.error(`[jobs] ${job.key} failed:`, error?.message ?? error);
      results.push({ key: job.key, tenantId: "", outcome: "failed" });
    }
  }
  return results;
}

export function startJobRunner(prisma, { intervalMs = MINUTE_MS } = {}) {
  let running = false;
  const handledSlots = new Map();
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runDueJobsOnce(prisma, { handledSlots });
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
