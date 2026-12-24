#!/usr/bin/env node
/**
 * Shared foundations 5.2a: dry-run report for moving qualifications into their own tables.
 * Read only (one READ ONLY transaction, rolled back). Changes nothing.
 *
 * Usage:
 *   node scripts/qualifications-report.mjs            (every department)
 *   node scripts/qualifications-report.mjs kankakee   (one department)
 *   node scripts/qualifications-report.mjs --full     (also print every person and seat)
 * Uses DATABASE_URL from .env.server.
 */
import fs from "node:fs";
import dotenv from "dotenv";
import pg from "pg";
import { buildBackfillPlan, summarizePlan } from "../server/qualifications/backfillPlan.mjs";

const args = process.argv.slice(2);
const full = args.includes("--full");
const onlySlug = args.find((arg) => !arg.startsWith("--")) ?? "";
const env = dotenv.parse(fs.readFileSync(".env.server"));
const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
const today = new Date().toISOString().slice(0, 10);

function printList(label, list) {
  console.log(`  ${label}: ${list.length === 0 ? "none" : ""}`);
  for (const entry of list) console.log(`    - ${entry}`);
}

const client = await pool.connect();
try {
  await client.query("BEGIN READ ONLY");
  const tenants = (await client.query(`select id, slug, name from "Tenant" order by slug`)).rows.filter(
    (tenant) => !onlySlug || tenant.slug === onlySlug,
  );
  for (const tenant of tenants) {
    const payload = (await client.query(`select "payloadJson" from "DepartmentDetails" where "tenantId" = $1`, [tenant.id])).rows[0]?.payloadJson ?? {};
    const users = (await client.query(`select id, username from "User" where "tenantId" = $1`, [tenant.id])).rows;
    const details = (await client.query(`select "userId", "firstName", "lastName" from "PersonnelDetails" where "tenantId" = $1`, [tenant.id])).rows;
    const overrideRequests = (await client.query(`select id, status, "personName" from "QualificationOverrideRequest" where "tenantId" = $1`, [tenant.id])).rows;
    const scheduleDays = (await client.query(`select "assignmentsJson" from "ScheduleAssignments" where "tenantId" = $1 and "dateKey" >= $2`, [tenant.id, today])).rows;
    const plan = buildBackfillPlan({ payload, users, details, overrideRequests, scheduleDays });
    if (plan.qualifications.length === 0 && plan.people.length === 0) {
      console.log(`\n== ${tenant.slug}: no qualifications or scheduler personnel; nothing to move.`);
      continue;
    }
    const summary = summarizePlan(plan);
    console.log(`\n== ${tenant.slug} (${tenant.name})`);
    console.log(`  Qualifications to create (in order): ${plan.qualifications.map((entry) => entry.name).join(", ") || "none"}`);
    console.log(`  Scheduler people: ${summary.people}, matched to an account: ${summary.peopleMatched}`);
    console.log(`  Person-qualification rows to create: ${summary.personQualificationRows}`);
    console.log(`  Saved schedule days from ${today} on: ${scheduleDays.length}`);
    printList("People with no account match (kept by name, no qualifications copied)", summary.peopleUnmatched);
    printList("Qualifications on people that are not on the department list (not copied)", summary.qualificationsNotOnList);
    printList("Seats whose requirement is not on the list (today: anyone with any listed qualification)", summary.seatsNotOnList);
    printList("Override rules naming a qualification not on the list", summary.overrideRulesNotOnList);
    printList("Kelly slots with no account match", summary.kellyUnmatched);
    printList("Override requests with no account match", summary.requestsUnmatched);
    printList("Names on future schedule days with no account match", summary.scheduleNamesUnmatched);
    console.log("  Seats (what each seat will accept; same people as today):");
    for (const unit of plan.seats) {
      const text = unit.seats
        .map((seat) => `${seat.slotIndex + 1}: ${seat.rule === "anyone" ? "anyone" : seat.accepts.join(" / ")}`)
        .join("  |  ");
      console.log(`    ${unit.apparatus}  ${text}`);
    }
    if (full) {
      console.log("  People:");
      for (const person of plan.people) {
        console.log(`    ${person.name} [${person.status}] ${person.qualifications.join(", ")}`);
      }
    }
  }
} finally {
  await client.query("ROLLBACK").catch(() => {});
  client.release();
  await pool.end();
}
