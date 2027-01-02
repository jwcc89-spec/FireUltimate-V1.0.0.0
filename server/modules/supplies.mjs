/**
 * Supplies (sprint C1, Logistics 4.1). Quantity on hand is the sum of signed transactions.
 * Every query filters on the department from tenantIdOf(request, response).
 * Items are never deleted: set active = false so the ledger stays.
 */
import { PublicError } from "../http/publicError.mjs";
import {
  formatDateOnly,
  oneOf,
  parseDateOnly,
  sendError,
  tenantIdOf,
  text,
} from "./moduleHelpers.mjs";

const LOCATION_KINDS = ["station", "apparatus", "kit"];
const TX_KINDS = ["receive", "use", "adjust", "transfer", "waste"];
const MAX_QUANTITY = 100_000;
const DEFAULT_WARNING_DAYS = 30;

function userIdOf(request) {
  return String(request.auth?.userId ?? "").slice(0, 60);
}

export function signedQuantity(kind, quantity) {
  const amount = Number(quantity);
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > MAX_QUANTITY) {
    throw new PublicError("Quantity must be a whole number other than 0.");
  }
  if (kind === "receive") return Math.abs(amount);
  if (kind === "use" || kind === "waste") return -Math.abs(amount);
  return amount;
}

export function onHandFrom(rows) {
  return rows.reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
}

function parsePositive(value, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > MAX_QUANTITY) {
    throw new PublicError(`${label} must be a whole number of 1 or more.`);
  }
  return number;
}

function parseNonNegative(value, label) {
  const number = Number(value ?? 0);
  if (!Number.isInteger(number) || number < 0 || number > MAX_QUANTITY) {
    throw new PublicError(`${label} must be a whole number of 0 or more.`);
  }
  return number;
}

function itemFields(body, { partial }) {
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const data = {};
  if (!partial || has("name")) {
    data.name = text(body.name, 120);
    if (!data.name) throw new PublicError("Enter an item name.");
  }
  if (!partial || has("category")) data.category = text(body.category, 80);
  if (!partial || has("unit")) data.unit = text(body.unit, 40);
  if (!partial || has("parLevel")) data.parLevel = parseNonNegative(body.parLevel, "Par level");
  if (!partial || has("minimum")) data.minimum = parseNonNegative(body.minimum, "Minimum");
  if (!partial || has("vendor")) data.vendor = text(body.vendor, 120);
  if (!partial || has("active")) data.active = body.active !== false;
  return data;
}

function serializeItem(row, onHand) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    unit: row.unit,
    parLevel: row.parLevel,
    minimum: row.minimum,
    vendor: row.vendor,
    active: row.active,
    onHand,
  };
}

function serializeLot(row, onHand, itemName) {
  return {
    id: row.id,
    itemId: row.itemId,
    itemName: itemName ?? row.item?.name ?? "",
    lotNumber: row.lotNumber,
    expiration: formatDateOnly(row.expiration),
    locationKind: row.locationKind,
    locationId: row.locationId,
    onHand,
  };
}

async function totalsBy(prisma, tenantId, field) {
  const rows = await prisma.supplyTransaction.findMany({
    where: { tenantId },
    select: { [field]: true, quantity: true },
  });
  const totals = new Map();
  for (const row of rows) totals.set(row[field], (totals.get(row[field]) ?? 0) + row.quantity);
  return totals;
}

async function loadSettings(prisma, tenantId) {
  const row = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  const payload = row?.payloadJson && typeof row.payloadJson === "object" && !Array.isArray(row.payloadJson) ? row.payloadJson : {};
  const days = Number(payload.suppliesSettings?.expirationWarningDays);
  return { expirationWarningDays: Number.isInteger(days) && days >= 0 && days <= 365 ? days : DEFAULT_WARNING_DAYS };
}

async function saveSettings(prisma, tenantId, body) {
  const days = Number(body.expirationWarningDays);
  if (!Number.isInteger(days) || days < 0 || days > 365) throw new PublicError("Warning days must be a whole number from 0 to 365.");
  const existing = await prisma.departmentDetails.findUnique({ where: { tenantId } });
  const payload = existing?.payloadJson && typeof existing.payloadJson === "object" && !Array.isArray(existing.payloadJson) ? { ...existing.payloadJson } : {};
  payload.suppliesSettings = { ...(payload.suppliesSettings && typeof payload.suppliesSettings === "object" ? payload.suppliesSettings : {}), expirationWarningDays: days };
  if (existing) {
    await prisma.departmentDetails.update({ where: { tenantId }, data: { payloadJson: payload } });
  } else {
    await prisma.departmentDetails.create({ data: { tenantId, payloadJson: payload } });
  }
  return { expirationWarningDays: days };
}

async function lookups(prisma, tenantId) {
  const details = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  const payload = details?.payloadJson && typeof details.payloadJson === "object" ? details.payloadJson : {};
  const stationRecords = Array.isArray(payload.stationRecords) ? payload.stationRecords : [];
  const stations = stationRecords.map((entry) => String(entry?.name ?? "").trim()).filter(Boolean);
  const master = Array.isArray(payload.masterApparatusRecords) ? payload.masterApparatusRecords : [];
  const apparatusSource = master.length > 0 ? master : Array.isArray(payload.apparatusRecords) ? payload.apparatusRecords : [];
  const apparatus = apparatusSource
    .map((entry) => {
      const id = String(entry?.unitId ?? entry?.commonName ?? "").trim();
      const commonName = String(entry?.commonName ?? "").trim();
      return { id, label: commonName && commonName !== id ? `${id} - ${commonName}` : id };
    })
    .filter((entry) => entry.id);
  const kits = await prisma.kit.findMany({
    where: { tenantId, deletedAt: null },
    select: { id: true, name: true, locationRef: true },
    orderBy: { name: "asc" },
  });
  return { stations, apparatus, kits: kits.map((kit) => ({ id: kit.id, label: kit.name, locationRef: kit.locationRef })) };
}

async function requireItem(prisma, tenantId, itemId, { activeOnly = false } = {}) {
  const item = await prisma.supplyItem.findFirst({ where: { id: itemId, tenantId, ...(activeOnly ? { active: true } : {}) } });
  if (!item) throw new PublicError("That supply item was not found.");
  return item;
}

async function requireLot(prisma, tenantId, lotId) {
  const lot = await prisma.supplyLot.findFirst({ where: { id: lotId, tenantId } });
  if (!lot) throw new PublicError("That lot was not found.");
  return lot;
}

async function lotOnHand(prisma, tenantId, lotId) {
  const rows = await prisma.supplyTransaction.findMany({ where: { tenantId, lotId }, select: { quantity: true } });
  return onHandFrom(rows);
}

async function writeTx(prisma, tenantId, request, data) {
  return prisma.supplyTransaction.create({
    data: {
      tenantId,
      userId: userIdOf(request),
      reason: text(data.reason, 300),
      sourceKind: text(data.sourceKind, 40),
      sourceId: text(data.sourceId, 60),
      fromLocationKind: data.fromLocationKind ?? "",
      fromLocationId: data.fromLocationId ?? "",
      toLocationKind: data.toLocationKind ?? "",
      toLocationId: data.toLocationId ?? "",
      itemId: data.itemId,
      lotId: data.lotId,
      kind: data.kind,
      quantity: data.quantity,
    },
  });
}

export async function supplyStock(prisma, tenantId) {
  const [items, lots, itemTotals, lotTotals] = await Promise.all([
    prisma.supplyItem.findMany({ where: { tenantId }, orderBy: { name: "asc" } }),
    prisma.supplyLot.findMany({ where: { tenantId }, include: { item: { select: { name: true } } }, orderBy: { lotNumber: "asc" } }),
    totalsBy(prisma, tenantId, "itemId"),
    totalsBy(prisma, tenantId, "lotId"),
  ]);
  return {
    items: items.map((row) => serializeItem(row, itemTotals.get(row.id) ?? 0)),
    lots: lots.map((row) => serializeLot(row, lotTotals.get(row.id) ?? 0, row.item?.name)),
  };
}

export async function supplyReorder(prisma, tenantId) {
  const { items } = await supplyStock(prisma, tenantId);
  return items.filter((item) => item.active && item.onHand < item.minimum);
}

export async function supplyExpiring(prisma, tenantId, { now = new Date() } = {}) {
  const settings = await loadSettings(prisma, tenantId);
  const { lots } = await supplyStock(prisma, tenantId);
  const today = formatDateOnly(now);
  const horizon = new Date(now.getTime() + settings.expirationWarningDays * 86_400_000);
  const horizonKey = formatDateOnly(horizon);
  return lots.filter((lot) => lot.onHand > 0 && lot.expiration && lot.expiration <= horizonKey).map((lot) => ({
    ...lot,
    status: lot.expiration < today ? "expired" : "soon",
  }));
}

export function register(app, prisma) {
  app.get("/api/supplies/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "supplies", tenant: request.tenant.slug });
  });

  app.get("/api/supplies", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const [stock, settings, places] = await Promise.all([
        supplyStock(prisma, tenantId),
        loadSettings(prisma, tenantId),
        lookups(prisma, tenantId),
      ]);
      response.json({ ok: true, data: { ...stock, settings, lookups: places } });
    } catch (error) {
      sendError(response, error, "Could not load supplies.");
    }
  });

  app.get("/api/supplies/reorder", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: await supplyReorder(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not load the reorder list.");
    }
  });

  app.get("/api/supplies/expiring", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: await supplyExpiring(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not load expiring lots.");
    }
  });

  app.post("/api/supplies", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const data = itemFields(request.body ?? {}, { partial: false });
      const row = await prisma.supplyItem.create({ data: { ...data, tenantId } });
      const stock = await supplyStock(prisma, tenantId);
      response.status(201).json({ ok: true, data: stock.items.find((item) => item.id === row.id) });
    } catch (error) {
      if (error?.code === "P2002") {
        sendError(response, new PublicError("An item with that name already exists."), "Could not save the item.");
        return;
      }
      sendError(response, error, "Could not save the item.");
    }
  });

  app.patch("/api/supplies/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await requireItem(prisma, tenantId, request.params.id);
      const data = itemFields(request.body ?? {}, { partial: true });
      await prisma.supplyItem.updateMany({ where: { id: request.params.id, tenantId }, data });
      const stock = await supplyStock(prisma, tenantId);
      response.json({ ok: true, data: stock.items.find((item) => item.id === request.params.id) });
    } catch (error) {
      sendError(response, error, "Could not save the item.");
    }
  });

  app.put("/api/supplies/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: await saveSettings(prisma, tenantId, request.body ?? {}) });
    } catch (error) {
      sendError(response, error, "Could not save supplies settings.");
    }
  });

  app.post("/api/supplies/receive", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const item = await requireItem(prisma, tenantId, text(body.itemId, 60), { activeOnly: true });
      const quantity = parsePositive(body.quantity, "Quantity");
      const locationKind = oneOf(body.locationKind, LOCATION_KINDS, "");
      const locationId = text(body.locationId, 80);
      if (!locationKind || !locationId) throw new PublicError("Pick a station, apparatus, or kit.");
      const lotNumber = text(body.lotNumber, 80);
      const expiration = parseDateOnly(body.expiration, "Expiration");
      let lot = await prisma.supplyLot.findFirst({
        where: { tenantId, itemId: item.id, lotNumber, locationKind, locationId },
      });
      if (!lot) {
        lot = await prisma.supplyLot.create({
          data: { tenantId, itemId: item.id, lotNumber, expiration, locationKind, locationId },
        });
      } else if (expiration && formatDateOnly(lot.expiration) !== formatDateOnly(expiration)) {
        await prisma.supplyLot.updateMany({ where: { id: lot.id, tenantId }, data: { expiration } });
      }
      await writeTx(prisma, tenantId, request, {
        itemId: item.id,
        lotId: lot.id,
        kind: "receive",
        quantity: signedQuantity("receive", quantity),
        reason: body.reason,
      });
      response.status(201).json({ ok: true, data: await supplyStock(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not receive the lot.");
    }
  });

  app.post("/api/supplies/move", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const kind = oneOf(body.kind, TX_KINDS, "");
      if (kind !== "use" && kind !== "waste" && kind !== "adjust") throw new PublicError("Pick use, waste, or adjust.");
      const lot = await requireLot(prisma, tenantId, text(body.lotId, 60));
      await requireItem(prisma, tenantId, lot.itemId);
      const onHand = await lotOnHand(prisma, tenantId, lot.id);
      let quantity;
      if (kind === "adjust") {
        const counted = parseNonNegative(body.counted, "Counted quantity");
        if (!text(body.reason, 300)) throw new PublicError("Enter a reason for the count difference.");
        quantity = counted - onHand;
        if (quantity === 0) throw new PublicError("The counted quantity matches what is on hand.");
      } else {
        quantity = signedQuantity(kind, parsePositive(body.quantity, "Quantity"));
        if (onHand + quantity < 0) throw new PublicError("That lot does not have that many on hand.");
      }
      await writeTx(prisma, tenantId, request, {
        itemId: lot.itemId,
        lotId: lot.id,
        kind,
        quantity,
        reason: body.reason,
      });
      response.status(201).json({ ok: true, data: await supplyStock(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not save the stock change.");
    }
  });

  app.post("/api/supplies/transfer", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const lot = await requireLot(prisma, tenantId, text(body.lotId, 60));
      const quantity = parsePositive(body.quantity, "Quantity");
      const locationKind = oneOf(body.locationKind, LOCATION_KINDS, "");
      const locationId = text(body.locationId, 80);
      if (!locationKind || !locationId) throw new PublicError("Pick where the lot is going.");
      if (lot.locationKind === locationKind && lot.locationId === locationId) throw new PublicError("Pick a different location.");
      const onHand = await lotOnHand(prisma, tenantId, lot.id);
      if (onHand < quantity) throw new PublicError("That lot does not have that many on hand.");
      let dest = await prisma.supplyLot.findFirst({
        where: { tenantId, itemId: lot.itemId, lotNumber: lot.lotNumber, locationKind, locationId },
      });
      if (!dest) {
        dest = await prisma.supplyLot.create({
          data: {
            tenantId,
            itemId: lot.itemId,
            lotNumber: lot.lotNumber,
            expiration: lot.expiration,
            locationKind,
            locationId,
          },
        });
      }
      await writeTx(prisma, tenantId, request, {
        itemId: lot.itemId,
        lotId: lot.id,
        kind: "transfer",
        quantity: -quantity,
        reason: body.reason,
        fromLocationKind: lot.locationKind,
        fromLocationId: lot.locationId,
        toLocationKind: locationKind,
        toLocationId: locationId,
      });
      await writeTx(prisma, tenantId, request, {
        itemId: lot.itemId,
        lotId: dest.id,
        kind: "transfer",
        quantity,
        reason: body.reason,
        fromLocationKind: lot.locationKind,
        fromLocationId: lot.locationId,
        toLocationKind: locationKind,
        toLocationId: locationId,
      });
      response.status(201).json({ ok: true, data: await supplyStock(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not transfer the lot.");
    }
  });
}
