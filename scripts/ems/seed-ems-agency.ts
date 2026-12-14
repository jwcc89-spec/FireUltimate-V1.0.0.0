/**
 * Writes the starting EMS agency settings (IDPH agency ID, EMS System number, name, state) for one department.
 * It only fills a department that has no EMS settings yet; add --force to overwrite the agency fields (units, crew,
 * demographics and hidden fields are never touched). Nothing else in the database changes.
 *
 * Usage (run after `npm run tenant:create`):
 *   node --env-file=.env.server ./node_modules/.bin/tsx scripts/ems/seed-ems-agency.ts \
 *     --slug ciems --agencyId 6773 --system 0746 --name "Crescent-Iroquois EMS" --state IL
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";

function parseArgv(): Record<string, string> {
  const out: Record<string, string> = {};
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg?.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = args[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i++;
    } else out[key] = "true";
  }
  return out;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is missing. Run with node --env-file=.env.server.");
  const args = parseArgv();
  const slug = (args.slug ?? "").trim().toLowerCase();
  const agencyId = (args.agencyId ?? "").trim();
  const system = (args.system ?? "").trim();
  const name = (args.name ?? "").trim();
  const state = (args.state ?? "IL").trim().toUpperCase();
  if (!slug) throw new Error("--slug is required.");
  if (!/^\d{3,10}$/.test(agencyId)) throw new Error("--agencyId must be the IDPH agency number (digits only).");
  if (system && !/^\d{4}$/.test(system)) throw new Error("--system must be 4 digits (IDPH EMS System number).");
  if (!name) throw new Error("--name is required.");

  const prisma = new PrismaClient({ adapter: new PrismaPg(new Pool({ connectionString: databaseUrl })) });
  try {
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) throw new Error(`No department with slug "${slug}". Run npm run tenant:create first.`);
    const row = await prisma.emsAgencySettings.findUnique({ where: { tenantId: tenant.id } });
    const current = row?.detailsJson && typeof row.detailsJson === "object" && !Array.isArray(row.detailsJson) ? (row.detailsJson as Record<string, unknown>) : {};
    const hasAgency = Boolean(String(current.agencyStateId ?? "").trim());
    if (hasAgency && args.force !== "true") {
      console.log(`"${slug}" already has agency ${String(current.agencyStateId)}. Nothing changed (add --force to overwrite).`);
      return;
    }
    const detailsJson = { ...current, agencyStateId: agencyId, agencyNumber: agencyId, agencyName: name, agencyState: state, ...(system ? { emsSystemCode: system } : {}) };
    await prisma.emsAgencySettings.upsert({
      where: { tenantId: tenant.id },
      create: { tenantId: tenant.id, detailsJson, updatedBy: "seed-ems-agency" },
      update: { detailsJson, updatedBy: "seed-ems-agency" },
    });
    console.log(`EMS agency settings saved for "${slug}": ${name}, IDPH ${agencyId}, system ${system || "(none)"}, ${state}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
