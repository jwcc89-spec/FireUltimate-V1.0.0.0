/**
 * Personnel details (Admin Functions > Personnel Management > Users): first and last name, personnel ID,
 * email, phone, and EMS level / license. One PersonnelDetails row per sign-in account.
 *
 * Who sees what:
 * - users.manage: every field for everyone in the department.
 * - ems.manage (without users.manage): names plus EMS level, license number and expiration, so the
 *   EMS Crew Roster can edit the same stored values.
 * - Each member: their own record; they may change only their own name, email and phone.
 * EMS charts get names and levels only (through /api/ems/settings), never license numbers.
 */
import { hasPermission } from "../auth/access.mjs";
import { withoutHiddenSuperadmins, writeAccountAudit } from "../auth/permissions.mjs";
import { PublicError } from "../http/publicError.mjs";
import { checkPhoneCode, sendPhoneCode } from "../notifications/phoneVerify.mjs";
import { actorOf, formatDateOnly, parseDateOnly, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const NAME_MAX = 100;
const MAX_IMPORT_ROWS = 500;

const ADMIN_FIELDS = [
  "firstName",
  "lastName",
  "personnelId",
  "email",
  "phone",
  "emsLevel",
  "emsLicenseNumber",
  "emsLicenseExpiresOn",
];
const EMS_FIELDS = ["emsLevel", "emsLicenseNumber", "emsLicenseExpiresOn"];
const SELF_FIELDS = ["firstName", "lastName", "email", "phone"];

const FIELD_LABELS = {
  firstName: "first name",
  lastName: "last name",
  personnelId: "personnel ID",
  email: "email",
  phone: "phone",
  emsLevel: "EMS level",
  emsLicenseNumber: "EMS license number",
  emsLicenseExpiresOn: "EMS license expiration",
};

/** "Mary Ann Smith" -> { firstName: "Mary Ann", lastName: "Smith" }. One word becomes the first name. */
export function splitFullName(fullName) {
  const clean = String(fullName ?? "").trim().replace(/\s+/g, " ");
  const at = clean.lastIndexOf(" ");
  if (at < 0) return { firstName: clean, lastName: "" };
  return { firstName: clean.slice(0, at), lastName: clean.slice(at + 1) };
}

/** US numbers become +1XXXXXXXXXX; numbers typed with a leading + keep their country code. Blank clears it. */
export function normalizePhone(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) {
    if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  } else if (digits.length === 10) {
    return `+1${digits}`;
  } else if (digits.length === 11 && digits.startsWith("1")) {
    return `+${digits}`;
  }
  throw new PublicError("Enter a 10-digit phone number, for example (815) 555-0142.");
}

export function normalizeEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email) return "";
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new PublicError("Enter a valid email address.");
  }
  return email;
}

/** Turns a request body into column values for the allowed keys. Keys the body leaves out are not touched. */
export function cleanPersonnelPatch(body, allowedKeys) {
  const source = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const data = {};
  for (const key of allowedKeys) {
    if (source[key] === undefined) continue;
    if (key === "firstName" || key === "lastName") data[key] = text(source[key], NAME_MAX);
    else if (key === "personnelId") data[key] = text(source[key], 50);
    else if (key === "email") data[key] = normalizeEmail(source[key]);
    else if (key === "phone") data[key] = normalizePhone(source[key]);
    else if (key === "emsLevel") data[key] = text(source[key], 20);
    else if (key === "emsLicenseNumber") data[key] = text(source[key], 50);
    else if (key === "emsLicenseExpiresOn") data[key] = parseDateOnly(source[key], "EMS license expiration");
  }
  if (data.firstName !== undefined && !data.firstName) throw new PublicError("First name is required.");
  return data;
}

function changedFields(existing, data) {
  return Object.keys(data).filter((key) => {
    const before = existing?.[key];
    const after = data[key];
    if (before instanceof Date || after instanceof Date) {
      return formatDateOnly(before ?? null) !== formatDateOnly(after ?? null);
    }
    return String(before ?? "") !== String(after ?? "");
  });
}

/** Stored first/last when they still match the account's display name; otherwise the display name split. */
export function namesFor(row, fullName) {
  const stored = `${row?.firstName ?? ""} ${row?.lastName ?? ""}`.trim().replace(/\s+/g, " ");
  if (row && stored && stored.toLowerCase() === String(fullName ?? "").trim().replace(/\s+/g, " ").toLowerCase()) {
    return { firstName: row.firstName, lastName: row.lastName };
  }
  return splitFullName(fullName);
}

export function serializePersonnel(user, row, fullName, scope) {
  const names = namesFor(row, fullName);
  const base = {
    userId: user.id,
    username: user.username,
    fullName,
    firstName: names.firstName,
    lastName: names.lastName,
    emsLevel: row?.emsLevel ?? "",
  };
  const ems = {
    emsLicenseNumber: row?.emsLicenseNumber ?? "",
    emsLicenseExpiresOn: formatDateOnly(row?.emsLicenseExpiresOn ?? null),
  };
  if (scope === "ems") return { ...base, ...ems };
  return {
    ...base,
    ...ems,
    personnelId: row?.personnelId ?? "",
    email: row?.email ?? "",
    phone: row?.phone ?? "",
    phoneVerified: Boolean(row?.phoneVerifiedAt),
  };
}

async function fullNameMap(prisma, tenantId) {
  const details = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  const names = details?.payloadJson?.userFullNames;
  const map = {};
  if (names && typeof names === "object" && !Array.isArray(names)) {
    for (const [username, fullName] of Object.entries(names)) {
      const key = String(username).trim().toLowerCase();
      if (key) map[key] = text(fullName, 200);
    }
  }
  return map;
}

async function holds(prisma, request, permission) {
  return hasPermission(prisma, request, permission);
}

async function readScope(prisma, request) {
  if (await holds(prisma, request, "users.manage")) return "all";
  if (await holds(prisma, request, "ems.manage")) return "ems";
  return null;
}

async function saveDetails(prisma, request, tenantId, user, data) {
  const existing = await prisma.personnelDetails.findUnique({ where: { userId: user.id } });
  const changes = changedFields(existing, data);
  if (changes.length === 0) return { row: existing, changes };
  const values = { ...data, updatedBy: actorOf(request) };
  if (changes.includes("phone")) values.phoneVerifiedAt = null;
  const row = await prisma.personnelDetails.upsert({
    where: { userId: user.id },
    create: { tenantId, userId: user.id, ...values },
    update: values,
  });
  await writeAccountAudit(prisma, {
    tenantId,
    actorUserId: request.auth?.userId ?? null,
    actorUsername: request.auth?.username ?? "",
    action: "personnel",
    targetUsername: user.username,
    detail: `Changed personnel details: ${changes.map((key) => FIELD_LABELS[key]).join(", ")}.`,
  });
  return { row, changes };
}

async function findTenantUser(prisma, tenantId, userId) {
  const id = text(userId, 100);
  if (!id) return null;
  return prisma.user.findFirst({ where: { id, tenantId }, select: { id: true, username: true } });
}

/** True when the name cells in a CSV row are blank or agree with the account's full name. */
export function csvNameMatches(fullName, firstName, lastName) {
  const full = String(fullName ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const first = String(firstName ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const last = String(lastName ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!first && !last) return true;
  if (first && last) return `${first} ${last}` === full;
  if (first) return full === first || full.startsWith(`${first} `);
  return full === last || full.endsWith(` ${last}`);
}

/** One CSV row: blank cells leave the stored value alone. Names change only to fix how the display name was split. */
export function importRowPatch(row, fullName) {
  const source = row && typeof row === "object" ? row : {};
  const filled = {};
  for (const key of ADMIN_FIELDS) {
    if (String(source[key] ?? "").trim()) filled[key] = source[key];
  }
  const notes = [];
  if (filled.firstName !== undefined || filled.lastName !== undefined) {
    const current = splitFullName(fullName);
    const first = text(filled.firstName ?? current.firstName, NAME_MAX);
    const last = text(filled.lastName ?? current.lastName, NAME_MAX);
    const joined = `${first} ${last}`.trim().replace(/\s+/g, " ").toLowerCase();
    if (joined === String(fullName ?? "").trim().replace(/\s+/g, " ").toLowerCase()) {
      filled.firstName = first;
      filled.lastName = last;
    } else {
      delete filled.firstName;
      delete filled.lastName;
      notes.push("Name differs from the account's full name, so it was not changed. Edit the user to rename them.");
    }
  }
  return { data: cleanPersonnelPatch(filled, ADMIN_FIELDS), notes };
}

export function register(app, prisma) {
  app.get("/api/personnel", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const scope = await readScope(prisma, request);
      if (!scope) {
        response.status(403).json({ ok: false, code: "FORBIDDEN", message: "You do not have permission to do that." });
        return;
      }
      const [users, rows, names] = await Promise.all([
        prisma.user
          .findMany({ where: { tenantId }, select: { id: true, username: true, role: true }, orderBy: { username: "asc" } })
          .then((rows) => withoutHiddenSuperadmins(rows, request.auth?.role)),
        prisma.personnelDetails.findMany({ where: { tenantId } }),
        fullNameMap(prisma, tenantId),
      ]);
      const byUser = new Map(rows.map((row) => [row.userId, row]));
      response.json({
        ok: true,
        scope,
        data: users.map((user) =>
          serializePersonnel(user, byUser.get(user.id), names[user.username.toLowerCase()] || user.username, scope),
        ),
      });
    } catch (error) {
      sendError(response, error, "Could not load personnel details.");
    }
  });

  app.get("/api/personnel/me", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const user = await findTenantUser(prisma, tenantId, request.auth?.userId);
      if (!user) {
        response.status(404).json({ ok: false, message: "Could not find your account. Sign out and sign in again." });
        return;
      }
      const [row, names] = await Promise.all([
        prisma.personnelDetails.findUnique({ where: { userId: user.id } }),
        fullNameMap(prisma, tenantId),
      ]);
      response.json({ ok: true, data: serializePersonnel(user, row, names[user.username.toLowerCase()] || user.username, "all") });
    } catch (error) {
      sendError(response, error, "Could not load your profile.");
    }
  });

  app.patch("/api/personnel/me", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const user = await findTenantUser(prisma, tenantId, request.auth?.userId);
      if (!user) {
        response.status(404).json({ ok: false, message: "Could not find your account. Sign out and sign in again." });
        return;
      }
      const data = cleanPersonnelPatch(request.body, SELF_FIELDS);
      const { row } = await saveDetails(prisma, request, tenantId, user, data);
      const names = await fullNameMap(prisma, tenantId);
      response.json({ ok: true, data: serializePersonnel(user, row, names[user.username.toLowerCase()] || user.username, "all") });
    } catch (error) {
      sendError(response, error, "Could not save your profile.");
    }
  });

  // Phone confirmation for text alerts: each member confirms only their own number.
  app.post("/api/personnel/me/phone/send-code", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const user = await findTenantUser(prisma, tenantId, request.auth?.userId);
      if (!user) throw new PublicError("Could not find your account. Sign out and sign in again.");
      response.json({ ok: true, data: await sendPhoneCode(prisma, { tenantId, userId: user.id }) });
    } catch (error) {
      sendError(response, error, "Could not send the code.");
    }
  });

  app.post("/api/personnel/me/phone/verify", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const user = await findTenantUser(prisma, tenantId, request.auth?.userId);
      if (!user) throw new PublicError("Could not find your account. Sign out and sign in again.");
      response.json({ ok: true, data: await checkPhoneCode(prisma, { tenantId, userId: user.id, code: request.body?.code }) });
    } catch (error) {
      sendError(response, error, "Could not check the code.");
    }
  });

  app.post("/api/personnel/import", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const rows = Array.isArray(request.body?.rows) ? request.body.rows : null;
      if (!rows || rows.length === 0) throw new PublicError("The file has no rows to import.");
      if (rows.length > MAX_IMPORT_ROWS) throw new PublicError(`Import up to ${MAX_IMPORT_ROWS} rows at a time.`);
      const [users, names] = await Promise.all([
        prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true } }),
        fullNameMap(prisma, tenantId),
      ]);
      const byUsername = new Map(users.map((user) => [user.username.toLowerCase(), user]));
      const byFullName = new Map();
      const sharedNames = new Set();
      for (const user of users) {
        const fullName = (names[user.username.toLowerCase()] || "").toLowerCase();
        if (!fullName) continue;
        if (byFullName.has(fullName)) sharedNames.add(fullName);
        else byFullName.set(fullName, user);
      }
      const results = [];
      for (const [index, row] of rows.entries()) {
        const username = text(row?.username, 100).toLowerCase();
        const typedName = `${text(row?.firstName, NAME_MAX)} ${text(row?.lastName, NAME_MAX)}`.trim().replace(/\s+/g, " ").toLowerCase();
        if (!username && typedName && sharedNames.has(typedName)) {
          results.push({ row: index, status: "error", username, message: "More than one account has this name. Add the Username." });
          continue;
        }
        const user = (username && byUsername.get(username)) || (!username && typedName ? byFullName.get(typedName) : undefined);
        if (!user) {
          results.push({ row: index, status: "notFound", username, message: username ? "No account with this username." : "No account with this full name." });
          continue;
        }
        const accountName = names[user.username.toLowerCase()] || user.username;
        if (username && !csvNameMatches(accountName, row?.firstName, row?.lastName)) {
          results.push({
            row: index,
            status: "error",
            username: user.username,
            message: `Username ${user.username} belongs to ${accountName}; the row's name does not match. Fix the row or leave the name blank.`,
          });
          continue;
        }
        try {
          const fullName = names[user.username.toLowerCase()] || user.username;
          const { data, notes } = importRowPatch(row, fullName);
          const { changes } = await saveDetails(prisma, request, tenantId, user, data);
          results.push({
            row: index,
            status: changes.length ? "updated" : "unchanged",
            username: user.username,
            message: notes.join(" "),
          });
        } catch (error) {
          results.push({
            row: index,
            status: "error",
            username: user.username,
            message: error instanceof PublicError ? error.message : "Could not save this row.",
          });
        }
      }
      response.json({ ok: true, data: results });
    } catch (error) {
      sendError(response, error, "Could not import personnel details.");
    }
  });

  const patchUser = (fields, failure) => async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const user = await findTenantUser(prisma, tenantId, request.params.userId);
      if (!user) {
        response.status(404).json({ ok: false, message: "User not found." });
        return;
      }
      const data = cleanPersonnelPatch(request.body, fields);
      const { row } = await saveDetails(prisma, request, tenantId, user, data);
      const names = await fullNameMap(prisma, tenantId);
      const scope = fields === EMS_FIELDS ? "ems" : "all";
      response.json({ ok: true, data: serializePersonnel(user, row, names[user.username.toLowerCase()] || user.username, scope) });
    } catch (error) {
      sendError(response, error, failure);
    }
  };

  app.patch("/api/personnel/:userId/ems", patchUser(EMS_FIELDS, "Could not save the EMS details."));
  app.patch("/api/personnel/:userId", patchUser(ADMIN_FIELDS, "Could not save personnel details."));
}

/** Names and EMS levels for the chart crew picker. Never includes license numbers or contact details. */
export async function memberLevels(prisma, tenantId) {
  const [rows, names] = await Promise.all([
    prisma.personnelDetails.findMany({
      where: { tenantId, NOT: { emsLevel: "" } },
      select: { emsLevel: true, user: { select: { username: true } } },
    }),
    fullNameMap(prisma, tenantId),
  ]);
  return rows
    .map((row) => ({ name: names[row.user.username.toLowerCase()] || row.user.username, level: row.emsLevel }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
