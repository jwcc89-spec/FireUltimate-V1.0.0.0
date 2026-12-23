/**
 * Member signing PIN. Only a bcrypt hash lives on User.pinHash; the PIN never goes into payloadJson,
 * a response, a log, or the audit trail. Five wrong tries lock the PIN for 15 minutes.
 *
 * Routes (all behind the sign-in middleware):
 *   GET  /api/auth/pin             — the signed-in member's own PIN status
 *   POST /api/auth/pin             — set or change the member's own PIN (needs their password)
 *   POST /api/users/:id/reset-pin  — admin clears a member's PIN (users.manage)
 */
import bcrypt from "bcryptjs";
import { accountChangeError, writeAccountAudit } from "./permissions.mjs";

export const PIN_MAX_TRIES = 5;
export const PIN_LOCK_MINUTES = 15;
const PIN_HASH_ROUNDS = 10;
const PIN_PATTERN = /^\d{4,6}$/;

/** Returns an error message, or null when the PIN is 4 to 6 digits and not one digit repeated. */
export function pinFormatError(pin) {
  const value = String(pin ?? "");
  if (!PIN_PATTERN.test(value)) return "Your PIN must be 4 to 6 digits.";
  if (/^(\d)\1+$/.test(value)) return "Pick a PIN that is not the same digit repeated.";
  return null;
}

export function hashPin(pin) {
  return bcrypt.hash(String(pin), PIN_HASH_ROUNDS);
}

/** Safe-to-show status; never includes the hash. */
export function pinStatus(user, now = new Date()) {
  const lockedUntil = user?.pinLockedUntil && user.pinLockedUntil > now ? user.pinLockedUntil : null;
  return {
    isSet: Boolean(user?.pinHash),
    setAt: user?.pinSetAt ? user.pinSetAt.toISOString() : null,
    lockedUntil: lockedUntil ? lockedUntil.toISOString() : null,
  };
}

function lockedMessage(lockedUntil, now) {
  const minutes = Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000));
  return `Too many wrong PIN tries. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

/**
 * Checks a member's PIN and records the try. Returns { ok: true } or { ok: false, reason, message }
 * where reason is "not-set", "locked", or "wrong". Always scoped to the tenant.
 */
export async function verifySigningPin(prisma, { tenantId, userId, pin, now = new Date() }) {
  const user = userId ? await prisma.user.findFirst({ where: { id: userId, tenantId } }) : null;
  if (!user?.pinHash) {
    return { ok: false, reason: "not-set", message: "Set your signing PIN in My Profile before signing." };
  }
  if (user.pinLockedUntil && user.pinLockedUntil > now) {
    return { ok: false, reason: "locked", message: lockedMessage(user.pinLockedUntil, now) };
  }
  const good = await bcrypt.compare(String(pin ?? ""), user.pinHash);
  if (good) {
    if (user.pinFailedAttempts || user.pinLockedUntil) {
      await prisma.user.updateMany({
        where: { id: user.id, tenantId },
        data: { pinFailedAttempts: 0, pinLockedUntil: null },
      });
    }
    return { ok: true };
  }
  // A lock that has already run out starts a fresh count.
  const priorTries = user.pinLockedUntil ? 0 : user.pinFailedAttempts || 0;
  const tries = priorTries + 1;
  if (tries >= PIN_MAX_TRIES) {
    const lockedUntil = new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000);
    await prisma.user.updateMany({
      where: { id: user.id, tenantId },
      data: { pinFailedAttempts: 0, pinLockedUntil: lockedUntil },
    });
    await writeAccountAudit(prisma, {
      tenantId,
      actorUserId: user.id,
      actorUsername: user.username,
      action: "pin-locked",
      targetUsername: user.username,
      detail: `Signing PIN locked for ${PIN_LOCK_MINUTES} minutes after ${PIN_MAX_TRIES} wrong tries.`,
    });
    return { ok: false, reason: "locked", message: lockedMessage(lockedUntil, now) };
  }
  await prisma.user.updateMany({
    where: { id: user.id, tenantId },
    data: { pinFailedAttempts: tries, pinLockedUntil: null },
  });
  const left = PIN_MAX_TRIES - tries;
  return { ok: false, reason: "wrong", message: `That PIN is not correct. ${left} ${left === 1 ? "try" : "tries"} left.` };
}

function sendFailure(response, status, message) {
  response.status(status).json({ ok: false, message });
}

/** verifyPassword(plain, stored) comes from the sign-in code so legacy password formats keep working. */
export function registerPinRoutes(app, prisma, { verifyPassword }) {
  app.get("/api/auth/pin", async (request, response) => {
    try {
      const tenantId = request.tenant?.id;
      const userId = request.auth?.userId;
      if (!tenantId || !userId) return sendFailure(response, 400, "Missing tenant context.");
      const user = await prisma.user.findFirst({ where: { id: userId, tenantId } });
      if (!user) return sendFailure(response, 404, "User not found.");
      response.json({ ok: true, data: pinStatus(user) });
    } catch {
      sendFailure(response, 500, "Could not load your PIN status.");
    }
  });

  app.post("/api/auth/pin", async (request, response) => {
    try {
      const tenantId = request.tenant?.id;
      const userId = request.auth?.userId;
      if (!tenantId || !userId) return sendFailure(response, 400, "Missing tenant context.");
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const currentPassword = String(body.currentPassword ?? "");
      if (!currentPassword) return sendFailure(response, 400, "Enter your password to set a PIN.");
      const formatError = pinFormatError(body.pin);
      if (formatError) return sendFailure(response, 400, formatError);
      const user = await prisma.user.findFirst({ where: { id: userId, tenantId } });
      if (!user) return sendFailure(response, 404, "User not found.");
      if (!(await verifyPassword(currentPassword, String(user.passwordHash ?? "")))) {
        return sendFailure(response, 401, "Your password is not correct.");
      }
      const setAt = new Date();
      await prisma.user.updateMany({
        where: { id: user.id, tenantId },
        data: { pinHash: await hashPin(body.pin), pinSetAt: setAt, pinFailedAttempts: 0, pinLockedUntil: null },
      });
      await writeAccountAudit(prisma, {
        tenantId,
        actorUserId: user.id,
        actorUsername: user.username,
        action: "set-pin",
        targetUsername: user.username,
        detail: user.pinHash ? "Changed own signing PIN." : "Set own signing PIN.",
      });
      response.json({ ok: true, data: pinStatus({ ...user, pinHash: "set", pinSetAt: setAt, pinLockedUntil: null }) });
    } catch {
      sendFailure(response, 500, "Could not save your PIN.");
    }
  });

  app.post("/api/users/:id/reset-pin", async (request, response) => {
    try {
      const tenantId = request.tenant?.id;
      if (!tenantId) return sendFailure(response, 400, "Missing tenant context.");
      const id = String(request.params.id ?? "").trim();
      const target = id ? await prisma.user.findFirst({ where: { id, tenantId } }) : null;
      if (!target) return sendFailure(response, 404, "User not found.");
      const denial = await accountChangeError(prisma, tenantId, request.auth, {
        action: "reset-pin",
        target,
        nextRole: target.role,
      });
      if (denial) return response.status(403).json({ ok: false, code: "FORBIDDEN", message: denial });
      await prisma.user.updateMany({
        where: { id: target.id, tenantId },
        data: { pinHash: null, pinSetAt: null, pinFailedAttempts: 0, pinLockedUntil: null },
      });
      await writeAccountAudit(prisma, {
        tenantId,
        actorUserId: request.auth?.userId ?? null,
        actorUsername: request.auth?.username ?? "",
        action: "reset-pin",
        targetUsername: target.username,
        detail: "Cleared signing PIN. The member sets a new one in My Profile.",
      });
      response.json({ ok: true, message: "PIN cleared. The member sets a new one in My Profile." });
    } catch {
      sendFailure(response, 500, "Could not reset the PIN.");
    }
  });
}
