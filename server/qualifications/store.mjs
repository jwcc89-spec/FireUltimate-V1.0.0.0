/**
 * Reads and writes the Qualification and PersonQualification tables (Shared foundations 5.2c).
 * Every query is tenant-scoped. The old payloadJson name lists are read once to fill an empty
 * department and are never written again.
 */
import {
  applyQualificationTables,
  dateOnly,
  nameKey,
  overrideRulesById,
  seatIdsForRecord,
  userIdsByName,
  usesEmsLicense,
} from "./effective.mjs";

export class QualificationError extends Error {}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function clean(value, max = 80) {
  return String(value ?? "").trim().slice(0, max);
}

async function readPayload(prisma, tenantId) {
  const details = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  return details?.payloadJson && typeof details.payloadJson === "object" ? details.payloadJson : {};
}

export async function loadQualificationTables(prisma, tenantId) {
  const [qualifications, holdings, users, details] = await Promise.all([
    prisma.qualification.findMany({ where: { tenantId } }),
    prisma.personQualification.findMany({ where: { tenantId } }),
    prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true, role: true } }),
    prisma.personnelDetails.findMany({
      where: { tenantId },
      select: { userId: true, firstName: true, lastName: true, emsLicenseExpiresOn: true },
    }),
  ]);
  return { qualifications, holdings, users, details };
}

/** The department payload the way the schedule, trades and overrides must read it. */
export async function effectiveDepartmentPayload(prisma, tenantId, payload) {
  const source = payload ?? (await readPayload(prisma, tenantId));
  const tables = await loadQualificationTables(prisma, tenantId);
  return applyQualificationTables(source, tables);
}

/** Copies the old lists into the tables for a department that has no rows yet. Only inserts. */
async function seedFromPayload(prisma, tenantId, payload) {
  if ((await prisma.qualification.count({ where: { tenantId } })) > 0) return;
  const names = [...new Set((Array.isArray(payload.personnelQualifications) ? payload.personnelQualifications : []).map((name) => clean(name)).filter(Boolean))];
  if (names.length === 0) return;
  const colors = payload.personnelQualificationColors ?? {};
  await prisma.qualification.createMany({
    data: names.map((name, sortOrder) => ({ tenantId, name, color: clean(colors[name], 20), sortOrder, updatedBy: "5.2c switch" })),
    skipDuplicates: true,
  });
  const { qualifications, users, details } = await loadQualificationTables(prisma, tenantId);
  const idByName = new Map(qualifications.map((entry) => [entry.name, entry.id]));
  const index = userIdsByName(payload, users, details);
  const rows = [];
  for (const record of Array.isArray(payload.schedulerPersonnelRecords) ? payload.schedulerPersonnelRecords : []) {
    const userId = index.get(nameKey(record?.name));
    if (!userId) continue;
    for (const name of Array.isArray(record.qualifications) ? record.qualifications : []) {
      const qualificationId = idByName.get(clean(name));
      if (qualificationId) rows.push({ tenantId, userId, qualificationId, updatedBy: "5.2c switch" });
    }
  }
  if (rows.length > 0) await prisma.personQualification.createMany({ data: rows, skipDuplicates: true });
}

/**
 * Before the list changes, pin every seat and override rule to ids, so a rename or reorder
 * cannot change who fits a seat.
 */
export async function prepareDepartment(prisma, tenantId) {
  const payload = await readPayload(prisma, tenantId);
  await seedFromPayload(prisma, tenantId, payload);
  const qualifications = await prisma.qualification.findMany({ where: { tenantId } });
  if (qualifications.length === 0) return;
  const apparatus = Array.isArray(payload.schedulerApparatusRecords) ? payload.schedulerApparatusRecords : [];
  const unpinned = apparatus.some((record) => !Array.isArray(record?.seatQualificationIds)) || !payload.qualificationOverridesById;
  if (!unpinned) return;
  await writePayload(prisma, tenantId, {
    ...payload,
    ...(apparatus.length > 0
      ? { schedulerApparatusRecords: apparatus.map((record) => ({ ...record, seatQualificationIds: seatIdsForRecord(record, qualifications) })) }
      : {}),
    qualificationOverridesById: overrideRulesById(payload, qualifications),
  });
}

async function writePayload(prisma, tenantId, payloadJson) {
  await prisma.departmentDetails.update({ where: { tenantId }, data: { payloadJson } });
}

export async function qualificationView(prisma, tenantId) {
  const payload = await effectiveDepartmentPayload(prisma, tenantId);
  return {
    qualificationList: payload.qualificationList ?? [],
    personnelQualifications: payload.personnelQualifications ?? [],
    personnelQualificationColors: payload.personnelQualificationColors ?? {},
    personnelQualificationOverrides: payload.personnelQualificationOverrides ?? {},
  };
}

async function findActive(prisma, tenantId, id) {
  const row = await prisma.qualification.findFirst({ where: { tenantId, id: clean(id), active: true } });
  if (!row) throw new QualificationError("That qualification is no longer on the list. Reload the page.");
  return row;
}

async function nameTaken(prisma, tenantId, name, exceptId = "") {
  const rows = await prisma.qualification.findMany({ where: { tenantId } });
  return rows.find((row) => row.id !== exceptId && nameKey(row.name) === nameKey(name));
}

export async function addQualification(prisma, tenantId, input, actor) {
  const name = clean(input?.name);
  if (!name) throw new QualificationError("Enter a qualification name.");
  await prepareDepartment(prisma, tenantId);
  const existing = await nameTaken(prisma, tenantId, name);
  if (existing?.active) throw new QualificationError(`${existing.name} is already on the list.`);
  const last = await prisma.qualification.findFirst({ where: { tenantId }, orderBy: { sortOrder: "desc" } });
  const sortOrder = last ? last.sortOrder + 1 : 0;
  if (existing) {
    // A removed qualification comes back with the people who held it.
    await prisma.qualification.update({ where: { id: existing.id }, data: { active: true, name, sortOrder, updatedBy: actor } });
    return;
  }
  await prisma.qualification.create({ data: { tenantId, name, sortOrder, updatedBy: actor } });
}

export async function updateQualification(prisma, tenantId, id, input, actor) {
  await prepareDepartment(prisma, tenantId);
  const row = await findActive(prisma, tenantId, id);
  const data = { updatedBy: actor };
  if (input?.color !== undefined) data.color = clean(input.color, 20);
  if (input?.name !== undefined) {
    const name = clean(input.name);
    if (!name) throw new QualificationError("Enter a qualification name.");
    const existing = await nameTaken(prisma, tenantId, name, row.id);
    if (existing) {
      throw new QualificationError(
        existing.active ? `${existing.name} is already on the list.` : `${existing.name} was removed earlier. Add it again instead of renaming to it.`,
      );
    }
    data.name = name;
  }
  await prisma.qualification.update({ where: { id: row.id }, data });
  if (data.name && data.name !== row.name) {
    await prisma.qualificationOverrideRequest.updateMany({
      where: { tenantId, requiredQualification: row.name },
      data: { requiredQualification: data.name },
    });
  }
  if (input?.override !== undefined) {
    const payload = await readPayload(prisma, tenantId);
    const qualifications = await prisma.qualification.findMany({ where: { tenantId } });
    const rules = overrideRulesById(payload, qualifications);
    if (input.override?.enabled === true) {
      const lower = clean(input.override.lowerQualificationId);
      rules[row.id] = {
        enabled: true,
        lowerQualificationId: lower !== row.id && qualifications.some((entry) => entry.id === lower && entry.active) ? lower : "",
      };
    } else {
      delete rules[row.id];
    }
    await writePayload(prisma, tenantId, { ...payload, qualificationOverridesById: rules });
  }
}

export async function reorderQualifications(prisma, tenantId, input, actor) {
  await prepareDepartment(prisma, tenantId);
  const rows = await prisma.qualification.findMany({ where: { tenantId, active: true }, orderBy: { sortOrder: "asc" } });
  const sent = Array.isArray(input?.ids) ? input.ids.map((id) => clean(id)) : [];
  const ordered = [
    ...sent.map((id) => rows.find((row) => row.id === id)).filter(Boolean),
    ...rows.filter((row) => !sent.includes(row.id)),
  ];
  await prisma.$transaction(
    ordered.map((row, sortOrder) => prisma.qualification.update({ where: { id: row.id }, data: { sortOrder, updatedBy: actor } })),
  );
}

export async function retireQualification(prisma, tenantId, id, actor) {
  await prepareDepartment(prisma, tenantId);
  const row = await findActive(prisma, tenantId, id);
  const payload = await readPayload(prisma, tenantId);
  const apparatus = Array.isArray(payload.schedulerApparatusRecords) ? payload.schedulerApparatusRecords : [];
  const onlyOn = [];
  const nextApparatus = apparatus.map((record) => ({
    ...record,
    seatQualificationIds: (record.seatQualificationIds ?? []).map((ids, slotIndex) => {
      if (!ids.includes(row.id)) return ids;
      const rest = ids.filter((entry) => entry !== row.id);
      if (rest.length === 0) onlyOn.push(`${record.apparatus} seat ${slotIndex + 1}`);
      return rest;
    }),
  }));
  if (onlyOn.length > 0) {
    throw new QualificationError(
      `${row.name} is the only accepted qualification on ${onlyOn.join(", ")}. Change those seats in Scheduler Apparatus first.`,
    );
  }
  const qualifications = await prisma.qualification.findMany({ where: { tenantId } });
  const rules = overrideRulesById(payload, qualifications);
  delete rules[row.id];
  for (const rule of Object.values(rules)) if (rule.lowerQualificationId === row.id) rule.lowerQualificationId = "";
  await writePayload(prisma, tenantId, {
    ...payload,
    ...(apparatus.length > 0 ? { schedulerApparatusRecords: nextApparatus } : {}),
    qualificationOverridesById: rules,
  });
  await prisma.qualification.update({ where: { id: row.id }, data: { active: false, updatedBy: actor } });
}

function toDate(value, label) {
  const text = clean(value, 10);
  if (!text) return null;
  const date = new Date(`${text}T00:00:00Z`);
  if (!DATE_PATTERN.test(text) || Number.isNaN(date.getTime()) || dateOnly(date) !== text) {
    throw new QualificationError(`Enter a real ${label} date.`);
  }
  return date;
}

/**
 * Replaces what each listed person holds. Removed (retired) qualifications stay for history.
 * @returns the saved qualification fields for those people.
 */
export async function savePeopleQualifications(prisma, tenantId, input, actor) {
  const entries = Array.isArray(input?.entries) ? input.entries.slice(0, 500) : [];
  if (entries.length === 0) return [];
  await prepareDepartment(prisma, tenantId);
  const payload = await readPayload(prisma, tenantId);
  const { qualifications, users, details } = await loadQualificationTables(prisma, tenantId);
  const active = qualifications.filter((entry) => entry.active);
  const byName = new Map(active.map((entry) => [entry.name, entry]));
  const index = userIdsByName(payload, users, details);
  const writes = [];
  const people = [];
  for (const entry of entries) {
    const name = clean(entry?.name, 200);
    const userId = users.some((user) => user.id === entry?.userId) ? entry.userId : index.get(nameKey(name));
    if (!userId) {
      throw new QualificationError(`${name || "That person"} does not match one account, so qualifications were not saved.`);
    }
    const wanted = new Map();
    for (const item of Array.isArray(entry.qualifications) ? entry.qualifications : []) {
      const qualification = byName.get(clean(item?.name));
      if (!qualification) throw new QualificationError(`${clean(item?.name)} is not on the qualification list. Reload the page.`);
      wanted.set(qualification.id, {
        issuedOn: toDate(item.issuedOn, "issued"),
        expiresOn: usesEmsLicense(qualification.name) ? null : toDate(item.expiresOn, "expiry"),
      });
    }
    writes.push(
      prisma.personQualification.deleteMany({
        where: {
          tenantId,
          userId,
          qualificationId: { in: active.map((row) => row.id).filter((id) => !wanted.has(id)) },
        },
      }),
    );
    for (const [qualificationId, dates] of wanted) {
      writes.push(
        prisma.personQualification.upsert({
          where: { userId_qualificationId: { userId, qualificationId } },
          update: { ...dates, updatedBy: actor },
          create: { tenantId, userId, qualificationId, ...dates, updatedBy: actor },
        }),
      );
    }
    people.push({ name, userId });
  }
  await prisma.$transaction(writes);
  const saved = applyQualificationTables(
    { schedulerPersonnelRecords: people, userFullNames: payload.userFullNames },
    await loadQualificationTables(prisma, tenantId),
  );
  return saved.schedulerPersonnelRecords ?? [];
}
