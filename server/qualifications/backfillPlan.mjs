/**
 * Shared foundations 5.2: works out how one department's qualification data moves into the
 * Qualification and PersonQualification tables. Pure: reads plain objects, writes nothing.
 * 5.2a prints it as a report; 5.2b writes it after the operator says go.
 *
 * Today's seat rule (server/trades/eligibility.mjs): the list order is the rank (top = highest);
 * a seat that requires X takes anyone whose best qualification is X or ranked above X; a seat
 * whose requirement is not on the list takes anyone with any listed qualification; a blank seat
 * takes anyone. The new seat lists below give exactly the same people.
 */

import { assignPeopleToSeats, readTradeDepartment, seatAccepts as acceptsOnSeat } from "../trades/eligibility.mjs";
import { applyQualificationTables } from "./effective.mjs";

function cleanName(value) {
  return String(value ?? "").trim();
}

/** Lowercase, single spaces: how names are matched to accounts. */
export function nameKey(value) {
  return cleanName(value).toLowerCase().replace(/\s+/g, " ");
}

function qualificationList(payload) {
  const raw = Array.isArray(payload.personnelQualifications) ? payload.personnelQualifications : [];
  const colors = payload.personnelQualificationColors && typeof payload.personnelQualificationColors === "object"
    ? payload.personnelQualificationColors
    : {};
  const seen = new Set();
  const list = [];
  for (const entry of raw) {
    const name = cleanName(entry);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    list.push({ name, color: cleanName(colors[name]), sortOrder: list.length });
  }
  return list;
}

/** name key -> Set of user ids, from the account username, userFullNames, and Personnel details names. */
function accountNameIndex(payload, users, details) {
  const index = new Map();
  const add = (name, userId) => {
    const key = nameKey(name);
    if (!key || !userId) return;
    if (!index.has(key)) index.set(key, new Set());
    index.get(key).add(userId);
  };
  const byUsername = new Map(users.map((user) => [nameKey(user.username), user.id]));
  for (const user of users) add(user.username, user.id);
  const fullNames = payload.userFullNames && typeof payload.userFullNames === "object" ? payload.userFullNames : {};
  for (const [username, fullName] of Object.entries(fullNames)) add(fullName, byUsername.get(nameKey(username)));
  for (const detail of details) add(`${cleanName(detail.firstName)} ${cleanName(detail.lastName)}`, detail.userId);
  return index;
}

function matchName(index, name) {
  const ids = index.get(nameKey(name));
  if (!ids || ids.size === 0) return { status: "unmatched", userId: null };
  if (ids.size > 1) return { status: "ambiguous", userId: null };
  return { status: "matched", userId: [...ids][0] };
}

function seatAccepts(requirement, qualifications) {
  const required = cleanName(requirement);
  if (!required) return { rule: "anyone", accepts: [] };
  const found = qualifications.find((entry) => entry.name === required);
  if (!found) {
    return { rule: "notOnList", accepts: qualifications.map((entry) => entry.name) };
  }
  return { rule: "rank", accepts: qualifications.filter((entry) => entry.sortOrder <= found.sortOrder).map((entry) => entry.name) };
}

function namesInSlot(value) {
  if (typeof value === "string") return value.split("||OT||").map(cleanName).filter(Boolean);
  if (Array.isArray(value)) return value.flatMap(namesInSlot);
  return [];
}

/** Every person name written on saved schedule days (seats, split-shift pieces, OT pairs). */
export function scheduleNames(scheduleDays) {
  const names = new Set();
  for (const day of scheduleDays) {
    const json = day?.assignmentsJson && typeof day.assignmentsJson === "object" ? day.assignmentsJson : {};
    for (const slots of Object.values(json.assignments ?? {})) for (const name of namesInSlot(slots)) names.add(name);
    for (const rows of Object.values(json.slotSegments ?? {})) {
      if (!Array.isArray(rows)) continue;
      for (const segments of rows) {
        if (!Array.isArray(segments)) continue;
        for (const segment of segments) {
          const name = cleanName(segment?.personnelName);
          if (name) names.add(name);
        }
      }
    }
  }
  return [...names];
}

export function buildBackfillPlan({ payload = {}, users = [], details = [], overrideRequests = [], scheduleDays = [] }) {
  const qualifications = qualificationList(payload);
  const known = new Set(qualifications.map((entry) => entry.name));
  const index = accountNameIndex(payload, users, details);

  const people = (Array.isArray(payload.schedulerPersonnelRecords) ? payload.schedulerPersonnelRecords : [])
    .map((record) => {
      const name = cleanName(record?.name);
      const quals = (Array.isArray(record?.qualifications) ? record.qualifications : []).map(cleanName).filter(Boolean);
      return {
        name,
        ...matchName(index, name),
        qualifications: [...new Set(quals.filter((entry) => known.has(entry)))],
        notOnList: [...new Set(quals.filter((entry) => !known.has(entry)))],
      };
    })
    .filter((person) => person.name);

  const seats = (Array.isArray(payload.schedulerApparatusRecords) ? payload.schedulerApparatusRecords : []).map((record) => {
    const minimum = Math.max(0, Math.floor(Number(record?.minimumPersonnel) || 0));
    const requirements = Array.isArray(record?.personnelRequirements) ? record.personnelRequirements : [];
    return {
      apparatus: cleanName(record?.apparatus),
      seats: Array.from({ length: Math.max(1, minimum) }, (_, slotIndex) => ({
        slotIndex,
        required: slotIndex < minimum ? cleanName(requirements[slotIndex]) : "",
        ...seatAccepts(slotIndex < minimum ? requirements[slotIndex] : "", qualifications),
      })),
    };
  });

  const overrideRules = Object.entries(
    payload.personnelQualificationOverrides && typeof payload.personnelQualificationOverrides === "object"
      ? payload.personnelQualificationOverrides
      : {},
  ).map(([required, rule]) => ({
    required: cleanName(required),
    lower: cleanName(rule?.lowerQualification),
    enabled: rule?.enabled === true,
    namesOnList: known.has(cleanName(required)) && (!cleanName(rule?.lowerQualification) || known.has(cleanName(rule?.lowerQualification))),
  }));

  const kelly = (Array.isArray(payload.kellyAssignments) ? payload.kellyAssignments : [])
    .map((entry) => cleanName(entry?.personnel))
    .filter(Boolean)
    .map((name) => ({ name, ...matchName(index, name) }));

  const requests = overrideRequests.map((request) => ({
    id: request.id,
    status: request.status,
    name: cleanName(request.personName),
    ...matchName(index, request.personName),
  }));

  const dayNames = scheduleNames(scheduleDays).map((name) => ({ name, ...matchName(index, name) }));

  return { qualifications, people, seats, overrideRules, kelly, requests, scheduleNames: dayNames };
}

export function summarizePlan(plan) {
  const count = (list, status) => list.filter((entry) => entry.status === status).length;
  return {
    qualifications: plan.qualifications.length,
    people: plan.people.length,
    peopleMatched: count(plan.people, "matched"),
    peopleUnmatched: plan.people.filter((entry) => entry.status !== "matched").map((entry) => `${entry.name} (${entry.status})`),
    personQualificationRows: plan.people.filter((entry) => entry.status === "matched").reduce((sum, entry) => sum + entry.qualifications.length, 0),
    qualificationsNotOnList: [...new Set(plan.people.flatMap((entry) => entry.notOnList))],
    seatsNotOnList: plan.seats.flatMap((unit) => unit.seats.filter((seat) => seat.rule === "notOnList").map((seat) => `${unit.apparatus} seat ${seat.slotIndex + 1} (${seat.required})`)),
    overrideRulesNotOnList: plan.overrideRules.filter((rule) => !rule.namesOnList).map((rule) => rule.required),
    kellyUnmatched: plan.kelly.filter((entry) => entry.status !== "matched").map((entry) => entry.name),
    requestsUnmatched: plan.requests.filter((entry) => entry.status !== "matched").map((entry) => entry.name),
    scheduleNamesUnmatched: plan.scheduleNames.filter((entry) => entry.status !== "matched").map((entry) => entry.name),
  };
}

/** The rank rule from before the switch, read from the old name lists only. */
function oldRankAllows(payload, person, requirement) {
  const order = qualificationList(payload).map((entry) => entry.name);
  const required = cleanName(requirement);
  if (!required) return true;
  const best = Math.min(...(person.qualifications ?? []).map((name) => order.indexOf(cleanName(name))).filter((index) => index >= 0));
  const needed = order.indexOf(required);
  return Number.isFinite(best) && (needed < 0 || best <= needed);
}

/**
 * Every scheduler person against every required seat: the old rank rule (read from payloadJson) vs the
 * live rule (what the schedule reads from the two tables, including expiry on `today`).
 * @param {{ qualifications: object[], holdings: object[], users: object[], details: object[] }} tables
 */
export function compareSeatRules({ payload, tables, today }) {
  const department = readTradeDepartment(applyQualificationTables(payload, tables));
  const before = new Map((payload.schedulerPersonnelRecords ?? []).map((record) => [nameKey(record?.name), record]));
  const requirements = new Map(
    (payload.schedulerApparatusRecords ?? []).map((record) => [cleanName(record?.apparatus), record?.personnelRequirements ?? []]),
  );
  const differences = [];
  let checked = 0;
  for (const apparatus of department.apparatus) {
    for (let slotIndex = 0; slotIndex < apparatus.minimumPersonnel; slotIndex += 1) {
      const seat = { slotIndex, accepts: acceptsOnSeat(apparatus, slotIndex) };
      for (const person of department.personnel) {
        const oldOk = oldRankAllows(payload, before.get(nameKey(person.name)) ?? {}, requirements.get(apparatus.label)?.[slotIndex]);
        const newOk = assignPeopleToSeats([person.name], [seat], department, today) !== null;
        checked += 1;
        if (oldOk !== newOk) {
          differences.push(`${person.name} on ${apparatus.label} seat ${slotIndex + 1}: old ${oldOk ? "yes" : "no"}, new ${newOk ? "yes" : "no"}`);
        }
      }
    }
  }
  return { checked, differences };
}
