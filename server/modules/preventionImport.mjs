/**
 * Bulk property import from the spreadsheet template, one property per row.
 * POST /api/prevention/properties/import with { rows, commit, existing }.
 * existing says what to do with a row whose address and unit already exist in the department:
 * "fill" (default) fills only the blank fields on that property, "skip" ignores it, "add" adds it again.
 * Without commit it only checks the rows (the preview). Needs prevention.manage; every query filters on tenant.
 * Rows without latitude and longitude are saved without a pin; nothing is looked up in bulk.
 */
import { randomUUID } from "node:crypto";
import { PublicError } from "../http/publicError.mjs";
import { normalizeAddress } from "./addressMatch.mjs";
import { actorOf, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";
import { assertCoordinatesPaired, contactFields, propertyFields } from "./prevention.mjs";
import { OCCUPANCY_TYPES, PROPERTY_TYPES } from "./preventionDefaults.mjs";

export const MAX_IMPORT_ROWS = 1000;

const EXISTING_MODES = ["fill", "skip", "add"];

const FILLABLE = [
  ["name", "Name"],
  ["city", "City"],
  ["state", "State"],
  ["postalCode", "Postal Code"],
  ["occupancyType", "Occupancy Type"],
  ["squareFeet", "Square Feet"],
  ["yearBuilt", "Year Built"],
];

const blank = (value) => value === null || value === undefined || String(value).trim() === "";

/**
 * Blank-field fill for one existing property. Mutates `current` so a later row for the same property
 * only fills what is still blank. Returns the property update, the owner contact to add, and field labels.
 */
export function fillBlanks(current, checked) {
  const data = {};
  const labels = [];
  for (const [key, label] of FILLABLE) {
    if (blank(current[key]) && !blank(checked.property[key])) {
      data[key] = checked.property[key];
      labels.push(label);
    }
  }
  if (current.latitude == null && current.longitude == null && checked.property.latitude != null) {
    data.latitude = checked.property.latitude;
    data.longitude = checked.property.longitude;
    labels.push("Location");
  }
  const details = current.detailsJson && typeof current.detailsJson === "object" ? current.detailsJson : {};
  const notes = checked.property.detailsJson?.notes ?? "";
  if (blank(details.notes) && !blank(notes)) {
    data.detailsJson = { ...details, notes };
    labels.push("Notes");
  }
  let owner = null;
  if (checked.owner && !current.hasOwner) {
    owner = { ...checked.owner, isPrimary: !current.hasPrimary };
    labels.push("Owner contact");
    current.hasOwner = true;
    if (owner.isPrimary) current.hasPrimary = true;
  }
  Object.assign(current, data);
  return { data, owner, labels };
}

const OWNER_KEYS = ["ownerFirstName", "ownerLastName", "ownerBusinessName", "ownerPhone", "ownerEmail"];

function duplicateKey(normalized, unit) {
  return `${normalized}|${String(unit ?? "").trim().toUpperCase()}`;
}

/** Turns one spreadsheet row into the same fields a person would type, with friendly errors. */
export function checkRow(raw) {
  const row = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const typeText = text(row.propertyType, 40).toLowerCase();
  if (typeText && !PROPERTY_TYPES.includes(typeText)) {
    throw new PublicError("Property Type must be Residential or Commercial.");
  }
  const occupancyText = text(row.occupancyType, 80);
  const occupancy = OCCUPANCY_TYPES.find((entry) => entry.toLowerCase() === occupancyText.toLowerCase()) ?? "";
  if (occupancyText && !occupancy) throw new PublicError(`Occupancy Type "${occupancyText}" is not in the list.`);
  const property = propertyFields(
    { ...row, propertyType: typeText || "residential", occupancyType: occupancy, photo: "", streetViewPanoId: "" },
    { partial: false, previousDetails: {} },
  );
  if (!property.address) throw new PublicError("Address is empty.");
  assertCoordinatesPaired(property.latitude, property.longitude);
  const hasOwner = OWNER_KEYS.some((key) => text(row[key], 200));
  const owner = hasOwner
    ? contactFields(
        {
          firstName: row.ownerFirstName,
          lastName: row.ownerLastName,
          businessName: row.ownerBusinessName,
          phone: row.ownerPhone,
          email: row.ownerEmail,
          role: "Owner",
          isPrimary: true,
        },
        { partial: false, previousDetails: {} },
      )
    : null;
  if (owner && !owner.firstName && !owner.lastName && !owner.businessName) {
    throw new PublicError("The owner needs a first, last or business name.");
  }
  return { property, owner };
}

export function register(app, prisma) {
  app.post("/api/prevention/properties/import", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const rows = request.body?.rows;
      if (!Array.isArray(rows) || rows.length === 0) throw new PublicError("The file has no property rows.");
      if (rows.length > MAX_IMPORT_ROWS) {
        throw new PublicError(`Import up to ${MAX_IMPORT_ROWS} properties at a time.`);
      }
      const commit = request.body?.commit === true;
      const legacy = request.body?.skipDuplicates === false ? "add" : "fill";
      const mode = EXISTING_MODES.includes(request.body?.existing) ? request.body.existing : legacy;
      const existing = await prisma.property.findMany({
        where: { tenantId, deletedAt: null },
        select: {
          id: true,
          normalizedAddress: true,
          unit: true,
          name: true,
          city: true,
          state: true,
          postalCode: true,
          occupancyType: true,
          squareFeet: true,
          yearBuilt: true,
          latitude: true,
          longitude: true,
          detailsJson: true,
        },
      });
      const known = new Map();
      for (const row of existing) {
        const key = duplicateKey(row.normalizedAddress, row.unit);
        if (!known.has(key)) known.set(key, { ...row, hasOwner: false, hasPrimary: false });
      }
      if (mode === "fill" && known.size > 0) {
        const contacts = await prisma.propertyContact.findMany({
          where: { tenantId, deletedAt: null, propertyId: { in: [...known.values()].map((row) => row.id) } },
          select: { propertyId: true, role: true, isPrimary: true },
        });
        const byId = new Map([...known.values()].map((row) => [row.id, row]));
        for (const contact of contacts) {
          const current = byId.get(contact.propertyId);
          if (!current) continue;
          if (contact.role === "Owner") current.hasOwner = true;
          if (contact.isPrimary) current.hasPrimary = true;
        }
      }
      const seen = new Set();
      const updates = new Map();
      const ownerAdds = [];
      const results = rows.map((raw, index) => {
        try {
          const checked = checkRow(raw);
          const key = duplicateKey(normalizeAddress(checked.property.address), checked.property.unit);
          const duplicate = known.has(key) ? "existing" : seen.has(key) ? "file" : "";
          seen.add(key);
          let fills = [];
          if (duplicate === "existing" && mode === "fill") {
            const current = known.get(key);
            const filled = fillBlanks(current, checked);
            fills = filled.labels;
            if (Object.keys(filled.data).length > 0) updates.set(current.id, { ...(updates.get(current.id) ?? {}), ...filled.data });
            if (filled.owner) ownerAdds.push({ ...filled.owner, propertyId: current.id });
          }
          return { index, ok: true, error: "", duplicate, fills, address: checked.property.address, checked };
        } catch (error) {
          const message = error instanceof PublicError ? error.message : "This row could not be read.";
          return { index, ok: false, error: message, duplicate: "", fills: [], address: text(raw?.address, 300), checked: null };
        }
      });

      let created = 0;
      let updated = 0;
      if (commit) {
        const actor = actorOf(request);
        const toSave = results.filter((result) => result.ok && (mode === "add" || !result.duplicate));
        const properties = [];
        const contacts = [];
        for (const result of toSave) {
          const id = randomUUID();
          properties.push({ ...result.checked.property, id, tenantId, createdBy: actor, updatedBy: actor });
          if (result.checked.owner) {
            contacts.push({ ...result.checked.owner, id: randomUUID(), tenantId, propertyId: id, createdBy: actor, updatedBy: actor });
          }
        }
        for (const owner of ownerAdds) contacts.push({ ...owner, id: randomUUID(), tenantId, createdBy: actor, updatedBy: actor });
        const touched = new Set([...updates.keys(), ...ownerAdds.map((owner) => owner.propertyId)]);
        const writes = [];
        if (properties.length > 0) writes.push(prisma.property.createMany({ data: properties }));
        for (const [id, data] of updates) {
          writes.push(prisma.property.updateMany({ where: { id, tenantId, deletedAt: null }, data: { ...data, updatedBy: actor } }));
        }
        if (contacts.length > 0) writes.push(prisma.propertyContact.createMany({ data: contacts }));
        if (writes.length > 0) await prisma.$transaction(writes);
        created = properties.length;
        updated = touched.size;
      }

      response.json({
        ok: true,
        data: {
          committed: commit,
          created,
          updated,
          mode,
          rows: results.map(({ index, ok, error, duplicate, fills, address }) => ({ index, ok, error, duplicate, fills, address })),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not import the properties.");
    }
  });
}
