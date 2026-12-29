/**
 * Controlled substances (Logistics Stage 2): drug list, lots, drug boxes, counts, events and reports.
 *
 * The ledger (ControlledEvent, ControlledEventLine, ControlledSignature) is append-only. There are no
 * edit or delete routes for it; a mistake gets a correction event that reverses the original. How many
 * of each lot are in each drug box is always added up from the ledger lines.
 *
 * Every count and event needs two PIN signatures: the signed-in member and a second member. Each signer
 * must hold controlled.sign and, when the department lists allowed EMS levels, have one of them on their
 * personnel record. Drugs, lots, drug boxes, settings and reports need controlled.manage (all mapped in
 * permissionForRequest). No patient details are stored.
 */
import { hasPermission, whoHasAccess } from "../auth/access.mjs";
import { verifySigningPin } from "../auth/pin.mjs";
import { PublicError } from "../http/publicError.mjs";
import { notifyEvent } from "../notifications/dispatch.mjs";
import {
  actorOf,
  detailsOf,
  formatDateOnly,
  isUniqueViolation,
  oneOf,
  parseDateOnly,
  sendError,
  tenantIdOf,
  text,
} from "./moduleHelpers.mjs";

export const TAG_COLORS = ["red", "green", "blue", "purple", "yellow", "orange"];
export const DEA_SCHEDULES = ["II", "III", "IV", "V"];
export const COUNT_FREQUENCIES = { "12h": 12, "24h": 24, weekly: 24 * 7, monthly: 24 * 31 };
export const TAG_NUMBER_MODES = ["required", "off"];
export const MOVE_TYPES = ["receive", "restock", "transfer", "administer", "waste", "dispose"];
const INBOUND_TYPES = new Set(["receive", "restock"]);
const OUTBOUND_TYPES = new Set(["transfer", "administer", "waste", "dispose"]);
const REASON_TYPES = new Set(["waste", "dispose"]);
export const DEFAULT_DRUGS = [
  { name: "Fentanyl", concentration: "50 mcg/mL", unit: "vial", deaSchedule: "II" },
  { name: "Ketamine", concentration: "50 mg/mL", unit: "vial", deaSchedule: "III" },
  { name: "Morphine", concentration: "10 mg/mL", unit: "vial", deaSchedule: "II" },
  { name: "Versed (Midazolam)", concentration: "5 mg/mL", unit: "vial", deaSchedule: "IV" },
];
export const DEFAULT_SETTINGS = { countFrequency: "24h", tagNumberMode: "required", signerLevels: [], expirationWarningDays: 30 };
const MAX_LINES = 50;
const MAX_QUANTITY = 1000;
const BACKDATE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;
const EMS_LEVEL_CODE = /^\d{7}$/;

// ----- Shapes -----

function serializeDrug(row) {
  return {
    id: row.id,
    name: row.name,
    concentration: row.concentration,
    unit: row.unit,
    deaSchedule: row.deaSchedule,
    active: row.active,
    sortOrder: row.sortOrder,
  };
}

function serializeLot(row) {
  return {
    id: row.id,
    drugId: row.drugId,
    lotNumber: row.lotNumber,
    expiresOn: formatDateOnly(row.expiresOn),
    active: row.active,
  };
}

function serializeBox(row) {
  return { id: row.id, name: row.name, kitType: row.kitType, locationRef: row.locationRef, sealed: detailsOf(row).seal === "tag" };
}

function settingsOf(row) {
  if (!row) return { ...DEFAULT_SETTINGS };
  const levels = Array.isArray(row.signerLevelsJson) ? row.signerLevelsJson.filter((code) => EMS_LEVEL_CODE.test(String(code))) : [];
  return {
    countFrequency: oneOf(row.countFrequency, Object.keys(COUNT_FREQUENCIES), DEFAULT_SETTINGS.countFrequency),
    tagNumberMode: oneOf(row.tagNumberMode, TAG_NUMBER_MODES, DEFAULT_SETTINGS.tagNumberMode),
    signerLevels: levels.map(String),
    expirationWarningDays: Number.isInteger(row.expirationWarningDays) ? row.expirationWarningDays : DEFAULT_SETTINGS.expirationWarningDays,
  };
}

export function serializeEvent(row, { boxesById, drugsById, lotsById }) {
  const details = detailsOf(row);
  return {
    id: row.id,
    eventNumber: row.eventNumber,
    eventType: row.eventType,
    kitId: row.kitId,
    kitName: boxesById.get(row.kitId)?.name ?? "",
    toKitId: row.toKitId,
    toKitName: row.toKitId ? boxesById.get(row.toKitId)?.name ?? "" : "",
    occurredAt: row.occurredAt.toISOString(),
    tagNumber: row.tagNumber,
    tagColor: row.tagColor,
    toTagNumber: text(details.toTag?.number, 40),
    toTagColor: text(details.toTag?.color, 20),
    flagged: row.flagged,
    reversesEventId: row.reversesEventId ?? null,
    reversesEventNumber: text(details.reversesEventNumber, 40),
    reversedByEventNumber: "",
    notes: text(details.notes, 2000),
    reason: text(details.reason, 1000),
    incidentNumber: text(details.incidentNumber, 60),
    openReason: text(details.openReason, 60),
    foundTag: details.foundTag && typeof details.foundTag === "object"
      ? { color: text(details.foundTag.color, 20), number: text(details.foundTag.number, 40), missing: details.foundTag.missing === true }
      : null,
    contents: Array.isArray(details.contents)
      ? details.contents.map((entry) => ({
          id: text(entry?.id, 60),
          label: text(entry?.label, 200),
          par: Number.isInteger(entry?.par) ? entry.par : 0,
          used: Number.isInteger(entry?.used) ? entry.used : 0,
          counted: Number.isInteger(entry?.counted) ? entry.counted : null,
          expiresOn: text(entry?.expiresOn, 10),
          flags: Array.isArray(entry?.flags) ? entry.flags.map((flag) => text(flag, 200)) : [],
        }))
      : [],
    problems: Array.isArray(details.problems) ? details.problems.map((entry) => text(entry, 300)) : [],
    explanations: Array.isArray(details.explanations)
      ? details.explanations.map((entry) => ({ userId: text(entry?.userId, 60), signerName: text(entry?.signerName, 200), text: text(entry?.text, 2000) }))
      : [],
    lines: (row.lines ?? []).map((line) => ({
      kitId: line.kitId,
      kitName: boxesById.get(line.kitId)?.name ?? "",
      drugId: line.drugId,
      drugName: drugLabel(drugsById.get(line.drugId)),
      lotId: line.lotId ?? null,
      lotNumber: line.lotId ? lotsById.get(line.lotId)?.lotNumber ?? "" : "",
      quantity: line.quantity,
      expected: line.expected ?? null,
      counted: line.counted ?? null,
    })),
    signatures: (row.signatures ?? []).map((signature) => ({
      userId: signature.userId,
      signerName: signature.signerName,
      emsLevel: signature.emsLevel,
      method: signature.method,
      signedAt: signature.signedAt.toISOString(),
    })),
    createdBy: row.createdBy,
  };
}

export function drugLabel(drug) {
  if (!drug) return "";
  return drug.concentration ? `${drug.name} ${drug.concentration}` : drug.name;
}

// ----- Reading helpers -----

export async function loadSettings(prisma, tenantId) {
  return settingsOf(await prisma.controlledSettings.findFirst({ where: { tenantId } }));
}

/** Seeds the four starting drugs the first time a department opens the list. Admins can change or turn off any of them. */
async function ensureDefaultDrugs(prisma, tenantId) {
  const count = await prisma.controlledDrug.count({ where: { tenantId } });
  if (count > 0) return;
  try {
    await prisma.controlledDrug.createMany({
      data: DEFAULT_DRUGS.map((drug, index) => ({ tenantId, ...drug, sortOrder: index, createdBy: "system", updatedBy: "system" })),
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
}

async function loadDrugs(prisma, tenantId) {
  await ensureDefaultDrugs(prisma, tenantId);
  const rows = await prisma.controlledDrug.findMany({ where: { tenantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

function isDrugBox(row) {
  return detailsOf(row).drugBox === true;
}

async function loadBoxes(prisma, tenantId) {
  const kits = await prisma.kit.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: "asc" } });
  return kits.filter(isDrugBox);
}

async function loadBox(prisma, tenantId, kitId, label = "Drug box") {
  const id = text(kitId, 60);
  const kit = id ? await prisma.kit.findFirst({ where: { id, tenantId, deletedAt: null } }) : null;
  if (!kit || !isDrugBox(kit)) throw new PublicError(`${label} was not found.`);
  return kit;
}

/** On-hand by box, drug and lot, added up from the ledger. Keys are `${kitId}|${lotId}`. */
export function onHandFrom(lines) {
  const byLot = new Map();
  for (const line of lines) {
    if (!line.lotId || !line.quantity) continue;
    const key = `${line.kitId}|${line.lotId}`;
    const entry = byLot.get(key) ?? { kitId: line.kitId, lotId: line.lotId, drugId: line.drugId, quantity: 0 };
    entry.quantity += line.quantity;
    byLot.set(key, entry);
  }
  return byLot;
}

/** A kit can stop being a drug box only once the ledger shows nothing left in it. */
export async function assertDrugBoxEmpty(prisma, tenantId, kitId) {
  const lines = await prisma.controlledEventLine.findMany({ where: { tenantId, kitId } });
  const stillHolds = [...onHandFrom(lines).values()].some((entry) => entry.quantity !== 0);
  if (stillHolds) throw new PublicError("This box still holds controlled drugs. Transfer or dispose of them first.");
}

function drugTotalsForBox(byLot, kitId) {
  const totals = new Map();
  for (const entry of byLot.values()) {
    if (entry.kitId !== kitId) continue;
    totals.set(entry.drugId, (totals.get(entry.drugId) ?? 0) + entry.quantity);
  }
  return totals;
}

/** The seal tag last written on a box: by a count, a box-opening event, or a transfer into it. */
export function currentTag(events, kitId) {
  let latest = null;
  for (const event of events) {
    let tag = null;
    if (event.kitId === kitId && (event.tagColor || event.tagNumber)) tag = { number: event.tagNumber, color: event.tagColor };
    const toTag = detailsOf(event).toTag;
    if (event.toKitId === kitId && toTag && (toTag.color || toTag.number)) tag = { number: text(toTag.number, 40), color: text(toTag.color, 20) };
    if (tag && (!latest || event.occurredAt > latest.at)) latest = { ...tag, at: event.occurredAt, eventNumber: event.eventNumber };
  }
  return latest;
}

/** A reseal of a drug box counts every drug, so it is a count too. */
function lastCountFor(events, kitId) {
  return events
    .filter((event) => (event.eventType === "count" || event.eventType === "reseal") && event.kitId === kitId)
    .sort((a, b) => b.occurredAt - a.occurredAt)[0] ?? null;
}

function countStatus(lastCount, settings, now) {
  if (!lastCount) return "never";
  const hours = COUNT_FREQUENCIES[settings.countFrequency] ?? 24;
  return now.getTime() - lastCount.occurredAt.getTime() > hours * 60 * 60 * 1000 ? "overdue" : "ok";
}

export async function lookups(prisma, tenantId) {
  const [kits, drugs, lots] = await Promise.all([
    prisma.kit.findMany({ where: { tenantId } }),
    prisma.controlledDrug.findMany({ where: { tenantId } }),
    prisma.controlledLot.findMany({ where: { tenantId } }),
  ]);
  return {
    boxesById: new Map(kits.map((row) => [row.id, row])),
    drugsById: new Map(drugs.map((row) => [row.id, row])),
    lotsById: new Map(lots.map((row) => [row.id, row])),
  };
}

export async function loadEventsWithParts(prisma, tenantId, where = {}) {
  const events = await prisma.controlledEvent.findMany({ where: { tenantId, ...where }, orderBy: { occurredAt: "desc" } });
  if (events.length === 0) return [];
  const ids = events.map((event) => event.id);
  const [lines, signatures] = await Promise.all([
    prisma.controlledEventLine.findMany({ where: { tenantId, eventId: { in: ids } } }),
    prisma.controlledSignature.findMany({ where: { tenantId, eventId: { in: ids } } }),
  ]);
  return events.map((event) => ({
    ...event,
    lines: lines.filter((line) => line.eventId === event.id),
    signatures: signatures.filter((signature) => signature.eventId === event.id),
  }));
}

// ----- Signing -----

async function signerName(prisma, tenantId, user) {
  const details = await prisma.personnelDetails.findFirst({ where: { tenantId, userId: user.id } });
  const name = [details?.firstName, details?.lastName].map((part) => text(part, 100)).filter(Boolean).join(" ");
  return { name: name || user.username, emsLevel: text(details?.emsLevel, 20) };
}

/**
 * Checks both signers and returns their signature rows. The signed-in member signs first; the second
 * member is picked from the signer list and types their own PIN on the same device.
 */
export async function checkSigners(prisma, request, tenantId, settings, raw, { count = 2, permission = "controlled.sign", checkLevels = true } = {}) {
  const firstId = text(request.auth?.userId, 60);
  const secondId = text(raw?.witnessUserId, 60);
  if (!firstId) throw new PublicError("Sign in again before signing.");
  if (count === 2 && !secondId) throw new PublicError("Pick the second signer.");
  if (count === 2 && secondId === firstId) throw new PublicError("The second signer must be a different person.");
  const entries = [{ userId: firstId, pin: raw?.pin, label: "Your" }];
  if (count === 2) entries.push({ userId: secondId, pin: raw?.witnessPin, label: "The second signer's" });
  const signatures = [];
  for (const entry of entries) {
    const user = await prisma.user.findFirst({ where: { id: entry.userId, tenantId }, select: { id: true, username: true, role: true } });
    if (!user) throw new PublicError(`${entry.label === "Your" ? "Your account" : "The second signer"} was not found in this department.`);
    const who = { tenant: { id: tenantId }, auth: { userId: user.id, username: user.username, role: user.role } };
    const person = await signerName(prisma, tenantId, user);
    if (!(await hasPermission(prisma, who, permission))) {
      throw new PublicError(
        permission === "controlled.sign" ? `${person.name} cannot sign controlled-substance records.` : `${person.name} cannot sign kit checks.`,
      );
    }
    if (checkLevels && settings.signerLevels.length > 0 && !settings.signerLevels.includes(person.emsLevel)) {
      throw new PublicError(`${person.name}'s EMS level on their personnel record is not allowed to sign.`);
    }
    if (!String(entry.pin ?? "").trim()) throw new PublicError(`${entry.label} PIN is required.`);
    const check = await verifySigningPin(prisma, { tenantId, userId: user.id, pin: entry.pin });
    if (!check.ok) {
      const message = check.reason === "wrong" ? `${entry.label} PIN is not right.` : `${person.name}: ${check.message}`;
      throw new PublicError(message);
    }
    signatures.push({ userId: user.id, signerName: person.name, emsLevel: person.emsLevel, method: "pin" });
  }
  return signatures;
}

// ----- Writing -----

export function readTag(raw, settings, label) {
  const color = oneOf(String(raw?.color ?? "").toLowerCase(), TAG_COLORS, "");
  if (!color) throw new PublicError(`Pick the ${label} color.`);
  const number = settings.tagNumberMode === "off" ? "" : text(raw?.number, 40);
  if (settings.tagNumberMode === "required" && !number) throw new PublicError(`Enter the ${label} number.`);
  return { color, number };
}

function readOccurredAt(raw, now) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return now;
  const date = new Date(String(raw));
  if (Number.isNaN(date.getTime())) throw new PublicError("The event time is not a valid time.");
  if (date.getTime() > now.getTime() + 5 * 60 * 1000) throw new PublicError("The event time cannot be in the future.");
  if (now.getTime() - date.getTime() > BACKDATE_LIMIT_MS) throw new PublicError("The event time cannot be more than 7 days ago.");
  return date;
}

function readQuantity(raw, label) {
  const quantity = Number(raw);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    throw new PublicError(`${label} must be a whole number from 1 to ${MAX_QUANTITY}.`);
  }
  return quantity;
}

async function nextEventNumber(prisma, tenantId, now, kind = "CS") {
  const prefix = `${kind}-${String(now.getUTCFullYear()).slice(2)}-`;
  const count = await prisma.controlledEvent.count({ where: { tenantId, eventNumber: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

/** Writes one event with its lines and signatures. Retries once if two events take the same number. */
export async function writeEvent(prisma, tenantId, actor, now, event, lines, signatures, numberKind = "CS") {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const eventNumber = await nextEventNumber(tx, tenantId, now, numberKind);
        const row = await tx.controlledEvent.create({ data: { tenantId, eventNumber, createdBy: actor, ...event } });
        if (lines.length > 0) {
          await tx.controlledEventLine.createMany({ data: lines.map((line) => ({ tenantId, eventId: row.id, ...line })) });
        }
        await tx.controlledSignature.createMany({
          data: signatures.map((signature) => ({ tenantId, eventId: row.id, signedAt: now, ...signature })),
        });
        return row;
      });
    } catch (error) {
      if (attempt === 0 && isUniqueViolation(error)) continue;
      throw error;
    }
  }
  throw new PublicError("Could not number the event. Try again.");
}

/** Compares a count with the ledger and the box's last seal tag. Returns what does not match. */
async function reviewCount(prisma, tenantId, body, settings) {
  const box = await loadBox(prisma, tenantId, body?.kitId);
  const tag = readTag(body?.tag, settings, "seal tag");
  const drugs = await loadDrugs(prisma, tenantId);
  const [lines, events] = await Promise.all([
    prisma.controlledEventLine.findMany({ where: { tenantId, kitId: box.id } }),
    prisma.controlledEvent.findMany({ where: { tenantId, OR: [{ kitId: box.id }, { toKitId: box.id }] } }),
  ]);
  const totals = drugTotalsForBox(onHandFrom(lines), box.id);
  const counts = body?.counts && typeof body.counts === "object" && !Array.isArray(body.counts) ? body.counts : {};
  const toCount = drugs.filter((drug) => drug.active || (totals.get(drug.id) ?? 0) > 0);
  const problems = [];
  const countLines = toCount.map((drug) => {
    const raw = counts[drug.id];
    const counted = Number(raw);
    if (raw === undefined || raw === null || String(raw).trim() === "" || !Number.isInteger(counted) || counted < 0 || counted > MAX_QUANTITY) {
      throw new PublicError(`Enter a whole-number count for ${drugLabel(drug)}.`);
    }
    const expected = totals.get(drug.id) ?? 0;
    if (counted !== expected) problems.push(`${drugLabel(drug)}: counted ${counted}, expected ${expected}`);
    return { kitId: box.id, drugId: drug.id, lotId: null, quantity: 0, expected, counted };
  });
  const lastTag = currentTag(events, box.id);
  const sameTag = lastTag && lastTag.color === tag.color && (settings.tagNumberMode === "off" || lastTag.number === tag.number);
  if (lastTag && !sameTag) {
    const was = [lastTag.color, lastTag.number].filter(Boolean).join(" ");
    const now = [tag.color, tag.number].filter(Boolean).join(" ");
    problems.push(`Seal tag changed with no logged event: was ${was}, found ${now}`);
  }
  return { box, tag, countLines, problems, lastTag };
}

function readExplanations(raw, signatures) {
  const list = raw && typeof raw === "object" ? raw : {};
  return signatures.map((signature, index) => {
    const value = text(index === 0 ? list.signer : list.witness, 2000);
    if (value.length < 5) throw new PublicError(`${signature.signerName} must explain the discrepancy.`);
    return { userId: signature.userId, signerName: signature.signerName, text: value };
  });
}

/** New lots on a receive come back with pending: true and are created only after both signers pass. */
async function readMoveLines(prisma, tenantId, eventType, body) {
  const rawLines = Array.isArray(body?.lines) ? body.lines : [];
  if (rawLines.length === 0) throw new PublicError("Add at least one drug.");
  if (rawLines.length > MAX_LINES) throw new PublicError(`An event can have up to ${MAX_LINES} lines.`);
  const drugs = await prisma.controlledDrug.findMany({ where: { tenantId } });
  const drugsById = new Map(drugs.map((drug) => [drug.id, drug]));
  const cleaned = [];
  for (const raw of rawLines) {
    let lot = null;
    if (eventType === "receive" && !raw?.lotId) {
      const drug = drugsById.get(text(raw?.drugId, 60));
      if (!drug || !drug.active) throw new PublicError("Pick a drug from the list for each line.");
      const lotNumber = text(raw?.lotNumber, 60);
      if (!lotNumber) throw new PublicError(`Enter the lot number for ${drugLabel(drug)}.`);
      const expiresOn = parseDateOnly(raw?.expiresOn, `The expiration for lot ${lotNumber}`);
      if (!expiresOn) throw new PublicError(`Enter the expiration for lot ${lotNumber}.`);
      lot = await prisma.controlledLot.findFirst({ where: { tenantId, drugId: drug.id, lotNumber } });
      if (lot && formatDateOnly(lot.expiresOn) !== formatDateOnly(expiresOn)) {
        throw new PublicError(`Lot ${lotNumber} is already on file with a different expiration.`);
      }
      if (!lot) {
        const pending = cleaned.find((entry) => entry.lot.pending && entry.lot.drugId === drug.id && entry.lot.lotNumber === lotNumber);
        lot = pending ? pending.lot : { id: null, pending: true, drugId: drug.id, lotNumber, expiresOn, active: true };
      }
    } else {
      const lotId = text(raw?.lotId, 60);
      lot = lotId ? await prisma.controlledLot.findFirst({ where: { id: lotId, tenantId } }) : null;
      if (!lot) throw new PublicError("Pick a lot for each line.");
      if (INBOUND_TYPES.has(eventType) && !lot.active) throw new PublicError(`Lot ${lot.lotNumber} is turned off.`);
    }
    const drug = drugsById.get(lot.drugId);
    cleaned.push({ lot, drug, quantity: readQuantity(raw?.quantity, `The quantity for lot ${lot.lotNumber}`) });
  }
  return cleaned;
}

/** Stops any event that would take a lot below zero in a box. */
export async function assertEnoughOnHand(prisma, tenantId, changes) {
  const kitIds = [...new Set(changes.map((line) => line.kitId))];
  const lines = await prisma.controlledEventLine.findMany({ where: { tenantId, kitId: { in: kitIds } } });
  const byLot = onHandFrom(lines);
  const after = new Map();
  for (const change of changes) {
    if (!change.lotId) continue;
    const key = `${change.kitId}|${change.lotId}`;
    after.set(key, (after.get(key) ?? byLot.get(key)?.quantity ?? 0) + change.quantity);
  }
  for (const [key, quantity] of after) {
    if (quantity < 0) {
      const change = changes.find((line) => `${line.kitId}|${line.lotId}` === key);
      throw new PublicError(`Not enough of lot ${change.lotNumber} in that box: this would leave ${quantity}.`);
    }
  }
}

// ----- Settings and lists -----

function readDrug(body) {
  const name = text(body?.name, 120);
  if (!name) throw new PublicError("Enter the drug name.");
  const sortOrder = Number(body?.sortOrder ?? 0);
  return {
    name,
    concentration: text(body?.concentration, 60),
    unit: text(body?.unit, 40) || "vial",
    deaSchedule: oneOf(body?.deaSchedule, DEA_SCHEDULES, "II"),
    active: body?.active !== false,
    sortOrder: Number.isInteger(sortOrder) ? Math.max(0, Math.min(sortOrder, 1000)) : 0,
  };
}

function readSettings(body) {
  const frequency = oneOf(body?.countFrequency, Object.keys(COUNT_FREQUENCIES), "");
  if (!frequency) throw new PublicError("Pick how often drug boxes are counted.");
  const tagNumberMode = oneOf(body?.tagNumberMode, TAG_NUMBER_MODES, "");
  if (!tagNumberMode) throw new PublicError("Pick whether the seal tag number is required.");
  const levels = Array.isArray(body?.signerLevels) ? body.signerLevels.map((code) => String(code ?? "").trim()) : [];
  if (levels.some((code) => !EMS_LEVEL_CODE.test(code))) throw new PublicError("One of the EMS levels is not valid.");
  const days = Number(body?.expirationWarningDays);
  if (!Number.isInteger(days) || days < 0 || days > 365) throw new PublicError("Expiration warning days must be 0 to 365.");
  return { countFrequency: frequency, tagNumberMode, signerLevelsJson: [...new Set(levels)].slice(0, 30), expirationWarningDays: days };
}

export function register(app, prisma) {
  app.get("/api/controlled/overview", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const now = new Date();
      const [settings, drugs, boxes, lines, events, lots] = await Promise.all([
        loadSettings(prisma, tenantId),
        loadDrugs(prisma, tenantId),
        loadBoxes(prisma, tenantId),
        prisma.controlledEventLine.findMany({ where: { tenantId } }),
        prisma.controlledEvent.findMany({ where: { tenantId } }),
        prisma.controlledLot.findMany({ where: { tenantId } }),
      ]);
      const byLot = onHandFrom(lines);
      const lotsById = new Map(lots.map((lot) => [lot.id, lot]));
      const warnBefore = now.getTime() + settings.expirationWarningDays * 24 * 60 * 60 * 1000;
      response.json({
        ok: true,
        data: {
          settings,
          drugs: drugs.map(serializeDrug),
          boxes: boxes.map((box) => {
            const lastCount = lastCountFor(events, box.id);
            const tag = currentTag(events, box.id);
            const totals = drugTotalsForBox(byLot, box.id);
            const expiring = [...byLot.values()].filter((entry) => {
              const lot = lotsById.get(entry.lotId);
              return entry.kitId === box.id && entry.quantity > 0 && lot && lot.expiresOn.getTime() <= warnBefore;
            }).length;
            return {
              ...serializeBox(box),
              onHand: Object.fromEntries(totals),
              lastCount: lastCount
                ? { eventNumber: lastCount.eventNumber, occurredAt: lastCount.occurredAt.toISOString(), flagged: lastCount.flagged }
                : null,
              tag: tag ? { number: tag.number, color: tag.color } : null,
              status: countStatus(lastCount, settings, now),
              expiringLots: expiring,
            };
          }),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load controlled substances.");
    }
  });

  app.get("/api/controlled/boxes/:kitId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const box = await loadBox(prisma, tenantId, request.params.kitId);
      const [drugs, lots, lines, events] = await Promise.all([
        loadDrugs(prisma, tenantId),
        prisma.controlledLot.findMany({ where: { tenantId } }),
        prisma.controlledEventLine.findMany({ where: { tenantId, kitId: box.id } }),
        prisma.controlledEvent.findMany({ where: { tenantId, OR: [{ kitId: box.id }, { toKitId: box.id }] } }),
      ]);
      const byLot = onHandFrom(lines);
      const lotsById = new Map(lots.map((lot) => [lot.id, lot]));
      const tag = currentTag(events, box.id);
      const lastCount = lastCountFor(events, box.id);
      response.json({
        ok: true,
        data: {
          box: serializeBox(box),
          tag: tag ? { number: tag.number, color: tag.color, at: tag.at.toISOString(), eventNumber: tag.eventNumber } : null,
          lastCount: lastCount ? { eventNumber: lastCount.eventNumber, occurredAt: lastCount.occurredAt.toISOString() } : null,
          drugs: drugs.map((drug) => {
            const drugLots = [...byLot.values()]
              .filter((entry) => entry.drugId === drug.id && entry.quantity !== 0)
              .map((entry) => ({ ...serializeLot(lotsById.get(entry.lotId)), onHand: entry.quantity }))
              .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
            return { ...serializeDrug(drug), onHand: drugLots.reduce((sum, lot) => sum + lot.onHand, 0), lots: drugLots };
          }),
        },
      });
    } catch (error) {
      if (error instanceof PublicError) {
        response.status(404).json({ ok: false, message: error.message });
        return;
      }
      sendError(response, error, "Could not load the drug box.");
    }
  });

  app.get("/api/controlled/signers", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const settings = await loadSettings(prisma, tenantId);
      const access = await whoHasAccess(prisma, tenantId, "controlled.sign");
      const allowed = access.filter((entry) => entry.hasAccess && entry.userId !== request.auth?.userId);
      const details = await prisma.personnelDetails.findMany({ where: { tenantId, userId: { in: allowed.map((entry) => entry.userId) } } });
      const byUser = new Map(details.map((row) => [row.userId, row]));
      const signers = allowed
        .map((entry) => {
          const row = byUser.get(entry.userId);
          const name = [row?.firstName, row?.lastName].map((part) => text(part, 100)).filter(Boolean).join(" ");
          return { userId: entry.userId, name: name || entry.username, emsLevel: text(row?.emsLevel, 20) };
        })
        .filter((signer) => settings.signerLevels.length === 0 || settings.signerLevels.includes(signer.emsLevel))
        .sort((a, b) => a.name.localeCompare(b.name));
      response.json({ ok: true, data: signers });
    } catch (error) {
      sendError(response, error, "Could not load signers.");
    }
  });

  // ----- Counts -----

  app.post("/api/controlled/counts/preview", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const settings = await loadSettings(prisma, tenantId);
      const review = await reviewCount(prisma, tenantId, request.body, settings);
      response.json({ ok: true, data: { problems: review.problems } });
    } catch (error) {
      sendError(response, error, "Could not check the count.");
    }
  });

  app.post("/api/controlled/counts", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const now = new Date();
      const actor = actorOf(request);
      const settings = await loadSettings(prisma, tenantId);
      const review = await reviewCount(prisma, tenantId, request.body, settings);
      const flagged = review.problems.length > 0;
      if (flagged) {
        const list = request.body?.explanations;
        if (!text(list?.signer, 2000) || !text(list?.witness, 2000)) {
          response.status(400).json({
            ok: false,
            code: "EXPLAIN",
            message: "This count does not match. Both signers must explain before signing.",
            problems: review.problems,
          });
          return;
        }
      }
      const signatures = await checkSigners(prisma, request, tenantId, settings, request.body?.signers);
      const explanations = flagged ? readExplanations(request.body?.explanations, signatures) : [];
      const row = await writeEvent(
        prisma,
        tenantId,
        actor,
        now,
        {
          eventType: "count",
          kitId: review.box.id,
          occurredAt: now,
          tagNumber: review.tag.number,
          tagColor: review.tag.color,
          flagged,
          detailsJson: { notes: text(request.body?.notes, 2000), problems: review.problems, explanations },
        },
        review.countLines,
        signatures,
      );
      if (flagged) {
        await notifyEvent(prisma, {
          tenantId,
          actorUserId: request.auth?.userId,
          eventKey: "controlled.discrepancy",
          title: `Controlled-substance discrepancy: ${review.box.name}`,
          body: `${row.eventNumber}: ${review.problems.join("; ")}`.slice(0, 500),
          linkPath: "/e-checks/controlled-substances",
        });
      }
      response.status(201).json({ ok: true, data: { id: row.id, eventNumber: row.eventNumber, flagged, problems: review.problems } });
    } catch (error) {
      sendError(response, error, "Could not save the count.");
    }
  });

  // ----- Events -----

  app.post("/api/controlled/events", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const now = new Date();
      const actor = actorOf(request);
      const settings = await loadSettings(prisma, tenantId);
      const eventType = text(body.eventType, 20);

      if (eventType === "correction") {
        const reason = text(body.reason, 1000);
        if (reason.length < 5) throw new PublicError("Explain why the event is being corrected.");
        const originalId = text(body.reversesEventId, 60);
        const original = originalId ? await prisma.controlledEvent.findFirst({ where: { id: originalId, tenantId } }) : null;
        if (!original) throw new PublicError("The event to correct was not found.");
        if (["count", "correction", "reseal"].includes(original.eventType)) {
          throw new PublicError("Counts, reseals and corrections cannot be reversed. Record a new count or event instead.");
        }
        const already = await prisma.controlledEvent.findFirst({ where: { tenantId, reversesEventId: original.id } });
        if (already) throw new PublicError(`${original.eventNumber} was already corrected by ${already.eventNumber}.`);
        const originalLines = await prisma.controlledEventLine.findMany({ where: { tenantId, eventId: original.id } });
        const lots = await prisma.controlledLot.findMany({ where: { tenantId } });
        const lotsById = new Map(lots.map((lot) => [lot.id, lot]));
        const reversed = originalLines.map((line) => ({
          kitId: line.kitId,
          drugId: line.drugId,
          lotId: line.lotId,
          quantity: -line.quantity,
        }));
        await assertEnoughOnHand(
          prisma,
          tenantId,
          reversed.map((line) => ({ ...line, lotNumber: lotsById.get(line.lotId)?.lotNumber })),
        );
        const signatures = await checkSigners(prisma, request, tenantId, settings, body.signers);
        const row = await writeEvent(
          prisma,
          tenantId,
          actor,
          now,
          {
            eventType: "correction",
            kitId: original.kitId,
            toKitId: original.toKitId,
            occurredAt: now,
            reversesEventId: original.id,
            detailsJson: { reason, notes: text(body.notes, 2000), reversesEventNumber: original.eventNumber },
          },
          reversed,
          signatures,
        );
        response.status(201).json({ ok: true, data: { id: row.id, eventNumber: row.eventNumber } });
        return;
      }

      if (!MOVE_TYPES.includes(eventType)) throw new PublicError("Pick what kind of event this is.");
      const box = await loadBox(prisma, tenantId, body.kitId);
      const toBox = eventType === "transfer" ? await loadBox(prisma, tenantId, body.toKitId, "The box to transfer to") : null;
      if (toBox && toBox.id === box.id) throw new PublicError("Pick a different box to transfer to.");
      const occurredAt = readOccurredAt(body.occurredAt, now);
      const tag = readTag(body.tag, settings, "new seal tag");
      const toTag = toBox ? readTag(body.toTag, settings, "receiving box's new seal tag") : null;
      const reason = text(body.reason, 1000);
      if (REASON_TYPES.has(eventType) && reason.length < 3) throw new PublicError(`Enter the reason for the ${eventType}.`);
      const moveLines = await readMoveLines(prisma, tenantId, eventType, body);
      const changesFor = () => {
        const changes = [];
        for (const { lot, quantity } of moveLines) {
          const sign = OUTBOUND_TYPES.has(eventType) ? -1 : 1;
          changes.push({ kitId: box.id, drugId: lot.drugId, lotId: lot.id, quantity: sign * quantity, lotNumber: lot.lotNumber });
          if (toBox) changes.push({ kitId: toBox.id, drugId: lot.drugId, lotId: lot.id, quantity, lotNumber: lot.lotNumber });
        }
        return changes;
      };
      await assertEnoughOnHand(prisma, tenantId, changesFor());
      const signatures = await checkSigners(prisma, request, tenantId, settings, body.signers);
      for (const entry of moveLines) {
        if (!entry.lot.pending) continue;
        const { drugId, lotNumber, expiresOn } = entry.lot;
        Object.assign(
          entry.lot,
          await prisma.controlledLot.create({ data: { tenantId, drugId, lotNumber, expiresOn, createdBy: actor, updatedBy: actor } }),
          { pending: false },
        );
      }
      const changes = changesFor();
      const row = await writeEvent(
        prisma,
        tenantId,
        actor,
        now,
        {
          eventType,
          kitId: box.id,
          toKitId: toBox?.id ?? "",
          occurredAt,
          tagNumber: tag.number,
          tagColor: tag.color,
          detailsJson: {
            notes: text(body.notes, 2000),
            reason,
            incidentNumber: eventType === "administer" ? text(body.incidentNumber, 60) : "",
            ...(toTag ? { toTag } : {}),
          },
        },
        changes.map((line) => ({ kitId: line.kitId, drugId: line.drugId, lotId: line.lotId, quantity: line.quantity })),
        signatures,
      );
      response.status(201).json({ ok: true, data: { id: row.id, eventNumber: row.eventNumber } });
    } catch (error) {
      sendError(response, error, "Could not save the event.");
    }
  });

  app.get("/api/controlled/events", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const from = parseDateOnly(request.query.from, "From");
      const to = parseDateOnly(request.query.to, "To");
      const kitId = text(request.query.kitId, 60);
      const userId = text(request.query.userId, 60);
      const eventType = text(request.query.eventType, 20);
      const where = {};
      if (eventType) where.eventType = eventType;
      let rows = (await loadEventsWithParts(prisma, tenantId, where)).filter((row) => !row.eventNumber.startsWith("KIT-"));
      if (from) rows = rows.filter((row) => row.occurredAt >= from);
      if (to) rows = rows.filter((row) => row.occurredAt < new Date(to.getTime() + 24 * 60 * 60 * 1000));
      if (kitId) rows = rows.filter((row) => row.kitId === kitId || row.toKitId === kitId);
      if (userId) rows = rows.filter((row) => row.signatures.some((signature) => signature.userId === userId));
      const parts = await lookups(prisma, tenantId);
      const reversedBy = new Map(rows.filter((row) => row.reversesEventId).map((row) => [row.reversesEventId, row.eventNumber]));
      const data = rows.slice(0, 500).map((row) => ({
        ...serializeEvent(row, parts),
        reversedByEventNumber: reversedBy.get(row.id) ?? "",
      }));
      response.json({ ok: true, data });
    } catch (error) {
      sendError(response, error, "Could not load events.");
    }
  });

  // ----- Drugs, lots, boxes, settings (controlled.manage for changes) -----

  app.get("/api/controlled/drugs", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: (await loadDrugs(prisma, tenantId)).map(serializeDrug) });
    } catch (error) {
      sendError(response, error, "Could not load drugs.");
    }
  });

  app.post("/api/controlled/drugs", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const actor = actorOf(request);
      await ensureDefaultDrugs(prisma, tenantId);
      const row = await prisma.controlledDrug.create({ data: { tenantId, ...readDrug(request.body), createdBy: actor, updatedBy: actor } });
      response.status(201).json({ ok: true, data: serializeDrug(row) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(400).json({ ok: false, message: "That drug and concentration are already on the list." });
        return;
      }
      sendError(response, error, "Could not save the drug.");
    }
  });

  app.patch("/api/controlled/drugs/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const result = await prisma.controlledDrug.updateMany({
        where: { id: request.params.id, tenantId },
        data: { ...readDrug(request.body), updatedBy: actorOf(request) },
      });
      if (result.count === 0) {
        response.status(404).json({ ok: false, message: "That drug was not found." });
        return;
      }
      const row = await prisma.controlledDrug.findFirst({ where: { id: request.params.id, tenantId } });
      response.json({ ok: true, data: serializeDrug(row) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(400).json({ ok: false, message: "That drug and concentration are already on the list." });
        return;
      }
      sendError(response, error, "Could not save the drug.");
    }
  });

  app.get("/api/controlled/lots", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const rows = await prisma.controlledLot.findMany({ where: { tenantId }, orderBy: { expiresOn: "asc" } });
      response.json({ ok: true, data: rows.map(serializeLot) });
    } catch (error) {
      sendError(response, error, "Could not load lots.");
    }
  });

  /** Fixing a typo is allowed until a lot is used on the ledger; after that only turning it on or off is. */
  app.patch("/api/controlled/lots/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const lot = await prisma.controlledLot.findFirst({ where: { id: request.params.id, tenantId } });
      if (!lot) {
        response.status(404).json({ ok: false, message: "That lot was not found." });
        return;
      }
      const used = (await prisma.controlledEventLine.count({ where: { tenantId, lotId: lot.id } })) > 0;
      const data = { active: request.body?.active !== false, updatedBy: actorOf(request) };
      const lotNumber = text(request.body?.lotNumber, 60);
      const expiresOn = parseDateOnly(request.body?.expiresOn, "The expiration");
      const changesFacts = (lotNumber && lotNumber !== lot.lotNumber) || (expiresOn && formatDateOnly(expiresOn) !== formatDateOnly(lot.expiresOn));
      if (changesFacts && used) throw new PublicError("This lot is already on the ledger. Only turning it on or off is allowed.");
      if (lotNumber) data.lotNumber = lotNumber;
      if (expiresOn) data.expiresOn = expiresOn;
      await prisma.controlledLot.updateMany({ where: { id: lot.id, tenantId }, data });
      const row = await prisma.controlledLot.findFirst({ where: { id: lot.id, tenantId } });
      response.json({ ok: true, data: serializeLot(row) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(400).json({ ok: false, message: "That lot number is already on file for this drug." });
        return;
      }
      sendError(response, error, "Could not save the lot.");
    }
  });

  app.get("/api/controlled/drug-boxes", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kits = await prisma.kit.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: "asc" } });
      response.json({ ok: true, data: kits.map((kit) => ({ ...serializeBox(kit), drugBox: isDrugBox(kit) })) });
    } catch (error) {
      sendError(response, error, "Could not load kits.");
    }
  });

  app.put("/api/controlled/drug-boxes/:kitId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kit = await prisma.kit.findFirst({ where: { id: request.params.kitId, tenantId, deletedAt: null } });
      if (!kit) {
        response.status(404).json({ ok: false, message: "That kit was not found." });
        return;
      }
      const drugBox = request.body?.drugBox === true;
      if (!drugBox) await assertDrugBoxEmpty(prisma, tenantId, kit.id);
      await prisma.kit.updateMany({
        where: { id: kit.id, tenantId, deletedAt: null },
        data: { detailsJson: { ...detailsOf(kit), drugBox }, updatedBy: actorOf(request) },
      });
      response.json({ ok: true, data: { ...serializeBox(kit), drugBox } });
    } catch (error) {
      sendError(response, error, "Could not save the kit.");
    }
  });

  app.get("/api/controlled/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: await loadSettings(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not load settings.");
    }
  });

  app.put("/api/controlled/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const data = { ...readSettings(request.body), updatedBy: actorOf(request) };
      const existing = await prisma.controlledSettings.findFirst({ where: { tenantId } });
      if (existing) await prisma.controlledSettings.updateMany({ where: { tenantId }, data });
      else await prisma.controlledSettings.create({ data: { tenantId, ...data } });
      response.json({ ok: true, data: await loadSettings(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not save settings.");
    }
  });

  // ----- Reports (controlled.manage) -----

  app.get("/api/controlled/reports/on-hand", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const now = new Date();
      const [settings, lines, parts] = await Promise.all([
        loadSettings(prisma, tenantId),
        prisma.controlledEventLine.findMany({ where: { tenantId } }),
        lookups(prisma, tenantId),
      ]);
      const warnBefore = now.getTime() + settings.expirationWarningDays * 24 * 60 * 60 * 1000;
      const rows = [...onHandFrom(lines).values()]
        .filter((entry) => entry.quantity !== 0)
        .map((entry) => {
          const lot = parts.lotsById.get(entry.lotId);
          const expiresAt = lot?.expiresOn?.getTime() ?? 0;
          return {
            kitId: entry.kitId,
            kitName: parts.boxesById.get(entry.kitId)?.name ?? "",
            locationRef: parts.boxesById.get(entry.kitId)?.locationRef ?? "",
            drugId: entry.drugId,
            drugName: drugLabel(parts.drugsById.get(entry.drugId)),
            deaSchedule: parts.drugsById.get(entry.drugId)?.deaSchedule ?? "",
            lotId: entry.lotId,
            lotNumber: lot?.lotNumber ?? "",
            expiresOn: lot ? formatDateOnly(lot.expiresOn) : "",
            onHand: entry.quantity,
            expiry: expiresAt < now.getTime() ? "expired" : expiresAt <= warnBefore ? "soon" : "ok",
          };
        })
        .sort((a, b) => a.kitName.localeCompare(b.kitName) || a.drugName.localeCompare(b.drugName) || a.expiresOn.localeCompare(b.expiresOn));
      response.json({ ok: true, data: { warningDays: settings.expirationWarningDays, rows } });
    } catch (error) {
      sendError(response, error, "Could not load the report.");
    }
  });
}
