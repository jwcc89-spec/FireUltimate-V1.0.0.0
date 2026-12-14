/**
 * Each member's saved table view (column order, widths, hidden columns, filters).
 * Any signed-in member reads and writes only their own rows. Every query filters on request.tenant.id
 * and the signed-in user's id, so one member never sees another member's view.
 */
import { sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const TABLE_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,59}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const DATE_RANGES = ["today", "last7", "last30", "last90", "thisYear", "custom"];
const MAX_COLUMNS = 100;

function plainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/** Keeps only the known keys, with sizes capped, so a stored view can never grow without limit. */
export function readPrefs(raw) {
  const body = plainObject(raw);
  const prefs = {};
  if (Array.isArray(body.order)) {
    prefs.order = body.order.slice(0, MAX_COLUMNS).map((id) => text(id, 60)).filter(Boolean);
  }
  const widths = {};
  for (const [id, value] of Object.entries(plainObject(body.widths)).slice(0, MAX_COLUMNS)) {
    const width = Number(value);
    if (id.length <= 60 && Number.isFinite(width)) widths[id] = Math.min(2000, Math.max(40, Math.round(width)));
  }
  if (Object.keys(widths).length > 0) prefs.widths = widths;
  const visibility = {};
  for (const [id, value] of Object.entries(plainObject(body.visibility)).slice(0, MAX_COLUMNS)) {
    if (id.length <= 60 && typeof value === "boolean") visibility[id] = value;
  }
  if (Object.keys(visibility).length > 0) prefs.visibility = visibility;
  const fieldFilters = {};
  for (const [id, raw] of Object.entries(plainObject(body.fieldFilters)).slice(0, MAX_COLUMNS)) {
    if (id.length > 60) continue;
    const entry = plainObject(raw);
    const filter = {};
    const value = text(entry.value, 200);
    if (value) filter.value = value;
    if (DATE_RANGES.includes(entry.range)) filter.range = entry.range;
    if (DATE_PATTERN.test(String(entry.from ?? ""))) filter.from = entry.from;
    if (DATE_PATTERN.test(String(entry.to ?? ""))) filter.to = entry.to;
    if (Object.keys(filter).length > 0) fieldFilters[id] = filter;
  }
  if (Object.keys(fieldFilters).length > 0) prefs.fieldFilters = fieldFilters;
  return prefs;
}

function tableIdOf(request, response) {
  const tableId = String(request.params.tableId ?? "");
  if (!TABLE_ID_PATTERN.test(tableId)) {
    response.status(400).json({ ok: false, message: "That table name is not valid." });
    return null;
  }
  return tableId;
}

function userIdOf(request, response) {
  const userId = text(request.auth?.userId, 100);
  if (!userId) {
    response.status(400).json({ ok: false, message: "Sign in with a department account to save a table view." });
    return null;
  }
  return userId;
}

export function register(app, prisma) {
  app.get("/api/table-prefs/:tableId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    const tableId = tableIdOf(request, response);
    if (!tableId) return;
    const userId = text(request.auth?.userId, 100);
    try {
      const row = userId
        ? await prisma.userTablePreference.findUnique({ where: { tenantId_userId_tableId: { tenantId, userId, tableId } } })
        : null;
      response.json({ ok: true, data: { prefs: row ? readPrefs(row.prefsJson) : null } });
    } catch (error) {
      sendError(response, error, "Could not load the table view.");
    }
  });

  app.put("/api/table-prefs/:tableId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    const tableId = tableIdOf(request, response);
    if (!tableId) return;
    const userId = userIdOf(request, response);
    if (!userId) return;
    try {
      const prefsJson = readPrefs(request.body);
      await prisma.userTablePreference.upsert({
        where: { tenantId_userId_tableId: { tenantId, userId, tableId } },
        create: { tenantId, userId, tableId, prefsJson },
        update: { prefsJson },
      });
      response.json({ ok: true, data: { prefs: prefsJson } });
    } catch (error) {
      sendError(response, error, "Could not save the table view.");
    }
  });

  /** Back to the table's default columns and no filters. */
  app.delete("/api/table-prefs/:tableId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    const tableId = tableIdOf(request, response);
    if (!tableId) return;
    const userId = userIdOf(request, response);
    if (!userId) return;
    try {
      await prisma.userTablePreference.deleteMany({ where: { tenantId, userId, tableId } });
      response.json({ ok: true, data: { prefs: null } });
    } catch (error) {
      sendError(response, error, "Could not reset the table view.");
    }
  });
}
