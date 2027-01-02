/**
 * When an account's display name changes, carry the new name into everything the schedule
 * links by name: Schedule Settings personnel, Kelly rotation slots, and saved schedule days.
 * Without this the person shows twice (old name on the schedule, a blank record under the new name).
 */

const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

/** Returns the payload with the name replaced, or null when nothing referenced the old name. */
export function renameInDepartmentPayload(payload, oldName, newName) {
  if (!payload || typeof payload !== "object") return null;
  let changed = false;
  const next = { ...payload };
  if (Array.isArray(payload.schedulerPersonnelRecords)) {
    next.schedulerPersonnelRecords = payload.schedulerPersonnelRecords.map((record) => {
      if (record && typeof record === "object" && same(record.name, oldName)) {
        changed = true;
        return { ...record, name: newName };
      }
      return record;
    });
  }
  if (Array.isArray(payload.kellyAssignments)) {
    next.kellyAssignments = payload.kellyAssignments.map((assignment) => {
      if (assignment && typeof assignment === "object" && same(assignment.personnel, oldName)) {
        changed = true;
        return { ...assignment, personnel: newName };
      }
      return assignment;
    });
  }
  return changed ? next : null;
}

/** One seat value; an overtime pair holds two names joined by ||OT||. */
function renameInSeat(value, oldName, newName) {
  if (typeof value !== "string") return value;
  const parts = value.split("||OT||");
  if (!parts.some((part) => same(part, oldName))) return value;
  return parts.map((part) => (same(part, oldName) ? newName : part)).join("||OT||");
}

/** Timed pieces of a split shift, stored as slotSegments[unit][seat][]. */
function renameInSegments(value, oldName, newName) {
  if (Array.isArray(value)) {
    const next = value.map((entry) => renameInSegments(entry, oldName, newName));
    return next.some((entry, index) => entry !== value[index]) ? next : value;
  }
  if (value && typeof value === "object" && same(value.personnelName, oldName)) {
    return { ...value, personnelName: newName };
  }
  return value;
}

/** Returns the assignmentsJson with the name replaced, or null when the day did not list the old name. */
export function renameInScheduleDay(assignmentsJson, oldName, newName) {
  if (!assignmentsJson || typeof assignmentsJson !== "object") return null;
  let changed = false;
  const next = { ...assignmentsJson };
  const assignments = assignmentsJson.assignments;
  if (assignments && typeof assignments === "object") {
    next.assignments = Object.fromEntries(
      Object.entries(assignments).map(([slot, names]) => [
        slot,
        Array.isArray(names)
          ? names.map((name) => {
              const renamed = renameInSeat(name, oldName, newName);
              if (renamed !== name) changed = true;
              return renamed;
            })
          : names,
      ]),
    );
  }
  const slotSegments = assignmentsJson.slotSegments;
  if (slotSegments && typeof slotSegments === "object") {
    next.slotSegments = Object.fromEntries(
      Object.entries(slotSegments).map(([slot, segments]) => {
        const renamed = renameInSegments(segments, oldName, newName);
        if (renamed !== segments) changed = true;
        return [slot, renamed];
      }),
    );
  }
  return changed ? next : null;
}

/**
 * Renames oldName to newName for one department. Skips when another account already uses
 * newName, so two people are never merged. Returns the number of schedule days changed.
 */
export async function renamePersonnelEverywhere(prisma, tenantId, oldName, newName, otherAccountNames = []) {
  const from = String(oldName ?? "").trim();
  const to = String(newName ?? "").trim();
  if (!tenantId || !from || !to || from === to) return 0;
  if (otherAccountNames.some((name) => same(name, to))) return 0;

  const details = await prisma.departmentDetails.findUnique({ where: { tenantId } });
  const nextPayload = renameInDepartmentPayload(details?.payloadJson, from, to);
  if (details && nextPayload) {
    await prisma.departmentDetails.update({ where: { tenantId }, data: { payloadJson: nextPayload } });
  }

  // Out of Rank approvals are matched to the seat by name.
  await prisma.qualificationOverrideRequest?.updateMany({
    where: { tenantId, personName: { equals: from, mode: "insensitive" } },
    data: { personName: to },
  });

  const days = await prisma.scheduleAssignments.findMany({
    where: { tenantId },
    select: { id: true, assignmentsJson: true },
  });
  let changedDays = 0;
  for (const day of days) {
    const nextDay = renameInScheduleDay(day.assignmentsJson, from, to);
    if (!nextDay) continue;
    await prisma.scheduleAssignments.update({ where: { id: day.id }, data: { assignmentsJson: nextDay } });
    changedDays += 1;
  }
  return changedDays;
}
