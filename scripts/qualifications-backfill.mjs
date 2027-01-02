#!/usr/bin/env node
/**
 * Shared foundations 5.2b: copies each department's qualification list and each person's
 * qualifications from payloadJson into Qualification and PersonQualification.
 * Only inserts missing rows. Never updates or deletes, and never touches payloadJson or schedules.
 *
 * Usage:
 *   node scripts/qualifications-backfill.mjs           (does the work, checks it, then rolls back)
 *   node scripts/qualifications-backfill.mjs --apply   (same, then commits if every check passes)
 *
 * One transaction for all departments. Any unmatched person, leftover row, or old-rule vs
 * new-rule difference rolls everything back. Uses DATABASE_URL from .env.server.
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import dotenv from "dotenv";
import pg from "pg";
import { buildBackfillPlan, compareSeatRules } from "../server/qualifications/backfillPlan.mjs";

const apply = process.argv.includes("--apply");
const UPDATED_BY = "5.2b backfill";
const env = dotenv.parse(fs.readFileSync(".env.server"));
const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
const client = await pool.connect();
const rows = async (sql, params = []) => (await client.query(sql, params)).rows;
const problems = [];
let committed = false;

async function tableCounts() {
  const [counts] = await rows(
    `select (select count(*)::int from "Qualification") as qualifications, (select count(*)::int from "PersonQualification") as people`,
  );
  return `Qualification ${counts.qualifications}, PersonQualification ${counts.people}`;
}

try {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
  console.log(`Before: ${await tableCounts()}`);
  for (const tenant of await rows(`select id, slug from "Tenant" order by slug`)) {
    const payload = (await rows(`select "payloadJson" from "DepartmentDetails" where "tenantId" = $1`, [tenant.id]))[0]?.payloadJson ?? {};
    const users = await rows(`select id, username from "User" where "tenantId" = $1`, [tenant.id]);
    const details = await rows(
      `select "userId", "firstName", "lastName", "emsLicenseExpiresOn"::text as "emsLicenseExpiresOn" from "PersonnelDetails" where "tenantId" = $1`,
      [tenant.id],
    );
    const plan = buildBackfillPlan({ payload, users, details });
    if (plan.qualifications.length === 0 && plan.people.length === 0) continue;

    for (const entry of plan.qualifications) {
      await client.query(
        `insert into "Qualification" ("id", "tenantId", "name", "color", "sortOrder", "updatedAt", "updatedBy")
         values ($1, $2, $3, $4, $5, now() at time zone 'utc', $6) on conflict ("tenantId", "name") do nothing`,
        [randomUUID(), tenant.id, entry.name, entry.color, entry.sortOrder, UPDATED_BY],
      );
    }
    const qualificationIds = new Map(
      (await rows(`select id, name from "Qualification" where "tenantId" = $1`, [tenant.id])).map((row) => [row.name, row.id]),
    );

    const expected = new Set();
    for (const person of plan.people) {
      if (person.status !== "matched") {
        problems.push(`${tenant.slug}: ${person.name} is ${person.status}`);
        continue;
      }
      for (const name of person.qualifications) {
        const qualificationId = qualificationIds.get(name);
        expected.add(`${person.userId}|${qualificationId}`);
        await client.query(
          `insert into "PersonQualification" ("id", "tenantId", "userId", "qualificationId", "updatedAt", "updatedBy")
           values ($1, $2, $3, $4, now() at time zone 'utc', $5) on conflict ("userId", "qualificationId") do nothing`,
          [randomUUID(), tenant.id, person.userId, qualificationId, UPDATED_BY],
        );
      }
    }

    const saved = await rows(
      `select "userId", "qualificationId", "expiresOn"::text as "expiresOn" from "PersonQualification" where "tenantId" = $1`,
      [tenant.id],
    );
    for (const row of saved) {
      if (!expected.has(`${row.userId}|${row.qualificationId}`)) problems.push(`${tenant.slug}: extra saved row for user ${row.userId}`);
    }
    if (qualificationIds.size !== plan.qualifications.length) problems.push(`${tenant.slug}: saved qualification list differs from the department list`);
    if (saved.length !== expected.size) problems.push(`${tenant.slug}: ${saved.length} person rows saved, ${expected.size} expected`);

    const qualifications = await rows(`select id, name, color, "sortOrder", active from "Qualification" where "tenantId" = $1`, [tenant.id]);
    const tables = { qualifications, holdings: saved, users, details };
    const { checked, differences } = compareSeatRules({ payload, tables, today: new Date().toISOString().slice(0, 10) });
    for (const difference of differences) problems.push(`${tenant.slug}: ${difference}`);
    console.log(
      `${tenant.slug}: ${qualificationIds.size} qualifications, ${saved.length} person rows, ${checked} person-and-seat checks, ${differences.length} differences`,
    );
  }
  console.log(`After: ${await tableCounts()}`);
  if (problems.length > 0) {
    console.log(`Problems (nothing saved):\n${problems.map((entry) => `  - ${entry}`).join("\n")}`);
    process.exitCode = 1;
  } else if (apply) {
    await client.query("COMMIT");
    committed = true;
    console.log("All checks passed. Saved.");
  } else {
    console.log("All checks passed. Dry run, nothing saved. Add --apply to save.");
  }
} finally {
  if (!committed) await client.query("ROLLBACK").catch(() => {});
  client.release();
  await pool.end();
}
