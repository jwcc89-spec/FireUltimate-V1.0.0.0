/**
 * Builds the department payload the schedule reads from the Qualification and PersonQualification
 * tables, and strips it again before it is saved. The old name lists stay in payloadJson, unchanged,
 * as a read-only fallback for one release. Pure: no database.
 */
import { legacySeatAccepts } from "./seatRules.mjs";

function clean(value) {
  return String(value ?? "").trim();
}

function records(value) {
  return Array.isArray(value) ? value.filter((entry) => entry && typeof entry === "object") : [];
}

function object(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/** Lowercase, single spaces: how names are matched to accounts. */
export function nameKey(value) {
  return clean(value).toLowerCase().replace(/\s+/g, " ");
}

/** name key -> user id, from the username, userFullNames and Personnel details. Shared names are left out. */
export function userIdsByName(payload, users, details) {
  const found = new Map();
  const add = (name, userId) => {
    const key = nameKey(name);
    if (!key || !userId) return;
    if (!found.has(key)) found.set(key, new Set());
    found.get(key).add(userId);
  };
  const byUsername = new Map(users.map((user) => [nameKey(user.username), user.id]));
  for (const user of users) add(user.username, user.id);
  for (const [username, fullName] of Object.entries(object(payload?.userFullNames))) {
    add(fullName, byUsername.get(nameKey(username)));
  }
  for (const detail of details) add(`${clean(detail.firstName)} ${clean(detail.lastName)}`, detail.userId);
  return new Map([...found].filter(([, ids]) => ids.size === 1).map(([key, ids]) => [key, [...ids][0]]));
}

/** Paramedic and EMT-B expire with the EMS license on Personnel details, so the date is entered once. */
export function usesEmsLicense(qualificationName) {
  return ["paramedic", "emt", "emtb", "emtbasic"].includes(clean(qualificationName).toLowerCase().replace(/[^a-z]/g, ""));
}

export function dateOnly(value) {
  if (!value) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : "";
}

function activeInOrder(qualifications) {
  return qualifications
    .filter((entry) => entry.active !== false)
    .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name));
}

/** Override rules keyed by qualification id. Rules saved before the move are still keyed by name. */
export function overrideRulesById(payload, qualifications) {
  const active = activeInOrder(qualifications);
  const ids = new Set(active.map((entry) => entry.id));
  if (payload?.qualificationOverridesById) {
    return Object.fromEntries(
      Object.entries(object(payload.qualificationOverridesById)).filter(([id]) => ids.has(id)),
    );
  }
  const idByName = new Map(active.map((entry) => [entry.name, entry.id]));
  const rules = {};
  for (const [name, rule] of Object.entries(object(payload?.personnelQualificationOverrides))) {
    const id = idByName.get(clean(name));
    if (!id || rule?.enabled !== true) continue;
    rules[id] = { enabled: true, lowerQualificationId: idByName.get(clean(rule.lowerQualification)) ?? "" };
  }
  return rules;
}

/** Accepted qualification ids per required seat. [] means anyone. */
export function seatIdsForRecord(record, qualifications) {
  const minimum = Math.max(0, Math.floor(Number(record?.minimumPersonnel) || 0));
  const active = activeInOrder(qualifications);
  const names = active.map((entry) => entry.name);
  const idByName = new Map(active.map((entry) => [entry.name, entry.id]));
  return Array.from({ length: minimum }, (_, slotIndex) => {
    const saved = record?.seatQualificationIds?.[slotIndex];
    if (Array.isArray(saved)) return saved.map(clean).filter(Boolean);
    const derived = legacySeatAccepts(record?.personnelRequirements?.[slotIndex], names);
    return (derived ?? []).map((name) => idByName.get(name));
  });
}

/**
 * @param {{ qualifications: object[], holdings: object[], users: object[], details: object[] }} tables
 * A department with no Qualification rows keeps its payload exactly as saved.
 */
export function applyQualificationTables(payload, { qualifications, holdings, users, details }) {
  const source = object(payload);
  if (qualifications.length === 0) return source;
  const active = activeInOrder(qualifications);
  const byId = new Map(active.map((entry) => [entry.id, entry]));
  const index = userIdsByName(source, users, details);
  const userIds = new Set(users.map((user) => user.id));
  const licenseByUser = new Map(details.map((detail) => [detail.userId, dateOnly(detail.emsLicenseExpiresOn)]));
  const heldByUser = new Map();
  for (const holding of holdings) {
    if (!byId.has(holding.qualificationId)) continue;
    if (!heldByUser.has(holding.userId)) heldByUser.set(holding.userId, new Map());
    heldByUser.get(holding.userId).set(holding.qualificationId, holding);
  }

  const schedulerPersonnelRecords = records(source.schedulerPersonnelRecords).map((record) => {
    const userId = index.get(nameKey(record.name)) ?? (userIds.has(record.userId) ? record.userId : "");
    if (!userId) return record;
    const held = heldByUser.get(userId) ?? new Map();
    const rows = active.filter((entry) => held.has(entry.id));
    const dates = rows.map((entry) => ({
      qualificationId: entry.id,
      name: entry.name,
      issuedOn: dateOnly(held.get(entry.id).issuedOn),
      expiresOn: usesEmsLicense(entry.name) ? (licenseByUser.get(userId) ?? "") : dateOnly(held.get(entry.id).expiresOn),
    }));
    return {
      ...record,
      userId,
      qualifications: rows.map((entry) => entry.name),
      qualificationDates: dates,
      qualificationExpires: Object.fromEntries(dates.filter((row) => row.expiresOn).map((row) => [row.name, row.expiresOn])),
    };
  });

  const schedulerApparatusRecords = records(source.schedulerApparatusRecords).map((record) => {
    const seatQualificationIds = seatIdsForRecord(record, qualifications);
    return {
      ...record,
      seatQualificationIds,
      // A seat whose whole list was retired takes nobody, never everybody.
      seatAccepts: seatQualificationIds.map((ids) =>
        ids.length === 0 ? null : ids.map((id) => byId.get(id)?.name).filter(Boolean),
      ),
    };
  });

  const personnelQualificationOverrides = {};
  for (const [id, rule] of Object.entries(overrideRulesById(source, qualifications))) {
    personnelQualificationOverrides[byId.get(id).name] = {
      enabled: rule.enabled === true,
      lowerQualification: byId.get(rule.lowerQualificationId)?.name ?? "",
    };
  }

  return {
    ...source,
    ...(Array.isArray(source.schedulerPersonnelRecords) ? { schedulerPersonnelRecords } : {}),
    ...(Array.isArray(source.schedulerApparatusRecords) ? { schedulerApparatusRecords } : {}),
    personnelQualifications: active.map((entry) => entry.name),
    personnelQualificationColors: Object.fromEntries(active.filter((entry) => entry.color).map((entry) => [entry.name, entry.color])),
    personnelQualificationOverrides,
    qualificationList: active.map((entry) => ({ id: entry.id, name: entry.name, usesLicense: usesEmsLicense(entry.name) })),
  };
}

const LEGACY_KEYS = [
  "personnelQualifications",
  "personnelQualificationColors",
  "personnelQualificationOverrides",
  "qualificationOverridesById",
];

/**
 * What a Department Details save may keep. Screens send back what they read, so the derived
 * qualification fields are dropped and the old lists stay as they were. Names get a userId.
 */
export function payloadForStorage(incoming, existing, { qualifications, users, details }) {
  const next = { ...object(incoming) };
  const previous = object(existing);
  delete next.qualificationList;
  const index = userIdsByName(next.userFullNames ? next : previous, users, details);
  const tableMode = qualifications.length > 0;

  if (Array.isArray(next.schedulerPersonnelRecords)) {
    const before = new Map(records(previous.schedulerPersonnelRecords).map((record) => [nameKey(record.name), record]));
    next.schedulerPersonnelRecords = records(next.schedulerPersonnelRecords).map((record) => {
      const { qualificationDates: _dates, qualificationExpires: _expires, userId: sentUserId, ...rest } = record;
      const userId = index.get(nameKey(record.name)) ?? (users.some((user) => user.id === sentUserId) ? sentUserId : "");
      const stored = before.get(nameKey(record.name));
      return {
        ...rest,
        ...(userId ? { userId } : {}),
        ...(tableMode ? { qualifications: Array.isArray(stored?.qualifications) ? stored.qualifications : [] } : {}),
      };
    });
  }

  if (Array.isArray(next.schedulerApparatusRecords)) {
    const before = new Map(records(previous.schedulerApparatusRecords).map((record) => [nameKey(record.apparatus), record]));
    const known = new Set(qualifications.map((entry) => entry.id));
    next.schedulerApparatusRecords = records(next.schedulerApparatusRecords).map((record) => {
      const { seatAccepts: _accepts, seatQualificationIds: sent, ...rest } = record;
      const stored = before.get(nameKey(record.apparatus));
      if (!tableMode) return rest;
      const seats = Array.isArray(sent) ? sent : stored?.seatQualificationIds;
      return {
        ...rest,
        personnelRequirements: Array.isArray(stored?.personnelRequirements) ? stored.personnelRequirements : [],
        ...(Array.isArray(seats)
          ? { seatQualificationIds: seats.map((ids) => (Array.isArray(ids) ? ids.filter((id) => known.has(id)) : [])) }
          : {}),
      };
    });
  }

  if (Array.isArray(next.kellyAssignments)) {
    next.kellyAssignments = records(next.kellyAssignments).map((entry) => {
      const { userId: _userId, ...rest } = entry;
      const userId = index.get(nameKey(entry.personnel));
      return userId ? { ...rest, userId } : rest;
    });
  }

  if (tableMode) {
    for (const key of LEGACY_KEYS) {
      if (previous[key] === undefined) delete next[key];
      else next[key] = previous[key];
    }
  }
  return next;
}

/**
 * Adds the account behind each name to a saved schedule day: `assignmentUserIds` in the same unit and
 * seat layout as `assignments`, and `userId` on each timed piece. Names stay the source for display.
 */
export function stampDayUserIds(assignmentsJson, index) {
  const day = object(assignmentsJson);
  if (Object.keys(day).length === 0) return assignmentsJson;
  const wrapped = day.assignments && typeof day.assignments === "object";
  const assignments = object(wrapped ? day.assignments : day);
  const idFor = (name) => index.get(nameKey(name)) ?? "";
  const assignmentUserIds = {};
  for (const [unitId, slots] of Object.entries(assignments)) {
    if (!Array.isArray(slots)) continue;
    assignmentUserIds[unitId] = slots.map((value) => String(value ?? "").split("||OT||").map(idFor).join("||OT||"));
  }
  const stampSegment = (segment) => {
    if (Array.isArray(segment)) return segment.map(stampSegment);
    if (!segment || typeof segment !== "object") return segment;
    const { userId: _userId, ...rest } = segment;
    const userId = idFor(segment.personnelName);
    return userId ? { ...rest, userId } : rest;
  };
  const slotSegments = Object.fromEntries(
    Object.entries(object(day.slotSegments)).map(([unitId, rows]) => [
      unitId,
      Array.isArray(rows) ? rows.map(stampSegment) : rows,
    ]),
  );
  return {
    ...(wrapped ? day : { assignments }),
    assignmentUserIds,
    ...(day.slotSegments ? { slotSegments } : {}),
  };
}
