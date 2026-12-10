/**
 * Each member's saved table view (column order, widths, hidden columns, filters).
 * Any signed-in member reads and writes only their own rows. Every query filters on request.tenant.id
 * and the signed-in user's id, so one member never sees another member's view.
 */
import { sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const TABLE_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,59}$/i;
export const FILTER_OPERATORS = ["contains", "equals", "notEquals", "startsWith", "isEmpty", "notEmpty"];
const MAX_COLUMNS = 100;
const MAX_FILTERS = 20;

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
  if (Array.isArray(body.filters)) {
    prefs.filters = body.filters
      .slice(0, MAX_FILTERS)
      .map((entry) => plainObject(entry))
      .filter((entry) => FILTER_OPERATORS.includes(entry.operator) && text(entry.columnId, 60))
      .map((entry, index) => ({
        id: text(entry.id, 40) || `f${index}`,
        columnId: text(entry.columnId, 60),
        operator: entry.operator,
        value: text(entry.value, 200),
      }));
  }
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
