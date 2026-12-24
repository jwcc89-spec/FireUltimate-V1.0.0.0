/**
 * Sealed kits (Logistics 2.5): the seal row on daily rig checks, the Open and Reseal check, and kit expirations.
 *
 * A kit set to "Tag seal" is not opened on the daily rig check; the crew types the seal they see and the app
 * compares it with the last seal applied. Any time the seal is broken the crew does one Open and Reseal check:
 * what was used, every item's count and expiration, and a new seal, signed by the kit's number of signers
 * (two for a drug box). Reseals are written to the same append-only event history as controlled substances
 * (ControlledEvent, type "reseal"): drug boxes number CS-, other kits KIT-. No schema change.
 *
 * Expirations come from each kit item's latest reseal or rig check, plus controlled lots on hand in drug boxes,
 * and warn ahead by the department's expiration warning days. Reads need page.kits.view; a reseal needs
 * inventory.complete, and for a drug box each signer also needs controlled.sign.
 */
import { hasPermission, whoHasAccess } from "../auth/access.mjs";
import { PublicError } from "../http/publicError.mjs";
import { notifyEvent } from "../notifications/dispatch.mjs";
import { kitContents, kitSealSettings } from "./checklists.mjs";
import {
  TAG_COLORS,
  assertEnoughOnHand,
  checkSigners,
  currentTag,
  drugLabel,
  loadEventsWithParts,
  loadSettings,
  lookups,
  onHandFrom,
  readTag,
  serializeEvent,
  writeEvent,
} from "./controlled.mjs";
import { actorOf, detailsOf, formatDateOnly, oneOf, parseDateOnly, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

export const SEAL_BROKEN_REASON = "Seal found broken or missing";
export const OPEN_REASONS = [
  "Used a medication or item",
  "Restock",
  "Expiring item",
  SEAL_BROKEN_REASON,
  "Scheduled check",
  "Other",
];
const DAY_MS = 24 * 60 * 60 * 1000;
const KIT_PREFIX = "kit-";
const CHECK_SUBJECT_KINDS = ["apparatus", "rigcheck"];
const MAX_COUNT = 10000;

function dateKeyOf(date) {
  return date.toISOString().slice(0, 10);
}

export function tagLabel(tag) {
  if (!tag) return "";
  if (tag.missing) return "missing";
  const color = tag.color ? tag.color[0].toUpperCase() + tag.color.slice(1) : "";
  return [color, tag.number].filter(Boolean).join(" ");
}

function sameTag(found, expected, numberMode) {
  return found.color === expected.color && (numberMode === "off" || found.number === expected.number);
}

async function kitEvents(prisma, tenantId, kitIds) {
  if (kitIds.length === 0) return [];
  return prisma.controlledEvent.findMany({ where: { tenantId, OR: [{ kitId: { in: kitIds } }, { toKitId: { in: kitIds } }] } });
}

async function loadKit(prisma, tenantId, kitId) {
  const id = text(kitId, 60);
  const kit = id ? await prisma.kit.findFirst({ where: { id, tenantId, deletedAt: null } }) : null;
  if (!kit) throw new PublicError("That kit was not found.");
  return kit;
}

/**
 * Every known expiration for each kit: kit items from the latest reseal or rig check that recorded them,
 * and controlled lots on hand in drug boxes. status is expired, soon (within the warning days), ok, or
 * unknown (an item that expires but has no date on record yet).
 */
export async function kitExpirations(prisma, tenantId, kits, { warningDays, now = new Date() }) {
  if (kits.length === 0) return [];
  const kitIds = kits.map((kit) => kit.id);
  const [events, submissions, lines, lots, drugs] = await Promise.all([
    prisma.controlledEvent.findMany({ where: { tenantId, eventType: "reseal", kitId: { in: kitIds } } }),
    prisma.checklistSubmission.findMany({ where: { tenantId, deletedAt: null, status: "Submitted", subjectKind: { in: CHECK_SUBJECT_KINDS } } }),
    prisma.controlledEventLine.findMany({ where: { tenantId, kitId: { in: kitIds } } }),
    prisma.controlledLot.findMany({ where: { tenantId } }),
    prisma.controlledDrug.findMany({ where: { tenantId } }),
  ]);
  const known = new Map();
  const note = (kitId, itemId, expiresOn, at) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(expiresOn ?? ""))) return;
    const key = `${kitId}|${itemId}`;
    const previous = known.get(key);
    if (!previous || at > previous.at) known.set(key, { expiresOn, at });
  };
  for (const event of events) {
    const contents = Array.isArray(detailsOf(event).contents) ? detailsOf(event).contents : [];
    for (const entry of contents) note(event.kitId, entry?.id, entry?.expiresOn, event.occurredAt);
  }
  for (const submission of submissions) {
    const results = submission.resultsJson && typeof submission.resultsJson === "object" ? submission.resultsJson : {};
    for (const [itemId, entry] of Object.entries(results)) {
      if (!itemId.startsWith(KIT_PREFIX) || !entry?.expiration) continue;
      const rest = itemId.slice(KIT_PREFIX.length);
      const kitId = kitIds.find((id) => rest.startsWith(`${id}-`));
      if (kitId) note(kitId, rest.slice(kitId.length + 1), entry.expiration, submission.completedOn);
    }
  }
  const today = dateKeyOf(now);
  const warnBefore = dateKeyOf(new Date(now.getTime() + warningDays * DAY_MS));
  const statusOf = (expiresOn) => (!expiresOn ? "unknown" : expiresOn < today ? "expired" : expiresOn <= warnBefore ? "soon" : "ok");
  const lotsById = new Map(lots.map((lot) => [lot.id, lot]));
  const drugsById = new Map(drugs.map((drug) => [drug.id, drug]));
  const byLot = onHandFrom(lines);
  const rows = [];
  for (const kit of kits) {
    const base = { kitId: kit.id, kitName: kit.name, locationRef: kit.locationRef };
    for (const item of kitContents(kit).filter((entry) => entry.expires)) {
      const expiresOn = known.get(`${kit.id}|${item.id}`)?.expiresOn ?? "";
      rows.push({ ...base, itemId: item.id, label: item.label, expiresOn, status: statusOf(expiresOn), controlled: false });
    }
    if (!kitSealSettings(kit).drugBox) continue;
    for (const entry of byLot.values()) {
      if (entry.kitId !== kit.id || entry.quantity <= 0) continue;
      const lot = lotsById.get(entry.lotId);
      if (!lot) continue;
      const expiresOn = formatDateOnly(lot.expiresOn);
      rows.push({
        ...base,
        itemId: `lot-${lot.id}`,
        label: `${drugLabel(drugsById.get(lot.drugId))} lot ${lot.lotNumber} (${entry.quantity})`,
        expiresOn,
        status: statusOf(expiresOn),
        controlled: true,
      });
    }
  }
  return rows.sort((a, b) => (a.expiresOn || "9999").localeCompare(b.expiresOn || "9999") || a.kitName.localeCompare(b.kitName));
}

/** Rig check sections for sealed kits: one Seal row each. The seal on record is never sent to the form. */
export async function sealedKitSections(prisma, tenantId, kits, now = new Date()) {
  const sealed = kits.filter((kit) => kitSealSettings(kit).seal === "tag");
  if (sealed.length === 0) return new Map();
  const settings = await loadSettings(prisma, tenantId);
  const [events, expirations] = await Promise.all([
    kitEvents(prisma, tenantId, sealed.map((kit) => kit.id)),
    kitExpirations(prisma, tenantId, sealed, { warningDays: settings.expirationWarningDays, now }),
  ]);
  return new Map(
    sealed.map((kit) => {
      const seal = currentTag(events, kit.id);
      return [
        kit.id,
        {
          id: `${KIT_PREFIX}${kit.id}`,
          title: `Kit: ${kit.name}`,
          defaultNa: false,
          kit: true,
          items: [
            {
              id: `${KIT_PREFIX}${kit.id}-seal`,
              label: "Seal",
              type: "kitSeal",
              kitId: kit.id,
              kitName: kit.name,
              numberMode: settings.tagNumberMode,
              sealedAt: seal ? seal.at.toISOString() : "",
              expiring: expirations
                .filter((row) => row.kitId === kit.id && (row.status === "soon" || row.status === "expired"))
                .map((row) => ({ label: row.label, expiresOn: row.expiresOn, status: row.status })),
            },
          ],
        },
      ];
    }),
  );
}

/** The crew's answer on a seal row, before it is compared. null until a color (and number, when required) is given. */
export function scoreSealAnswer(item, entry) {
  if (entry?.sealMissing === true) return { result: "X", sealMissing: true, sealColor: "", sealNumber: "", flags: ["Seal missing or broken"], noWorkOrder: true };
  const sealColor = oneOf(String(entry?.sealColor ?? "").toLowerCase(), TAG_COLORS, "");
  const sealNumber = item.numberMode === "off" ? "" : text(entry?.sealNumber, 40);
  if (!sealColor || (item.numberMode !== "off" && !sealNumber)) return null;
  return { result: "OK", sealMissing: false, sealColor, sealNumber, flags: [], noWorkOrder: true };
}

/** On submit: compares each seal answer with the last seal applied. Returns the kits with a problem. */
export async function compareSealAnswers(prisma, tenantId, results, items) {
  const sealItems = items.filter((item) => item.type === "kitSeal" && results[item.id]);
  if (sealItems.length === 0) return [];
  const settings = await loadSettings(prisma, tenantId);
  const events = await kitEvents(prisma, tenantId, sealItems.map((item) => item.kitId));
  const problems = [];
  for (const item of sealItems) {
    const entry = results[item.id];
    const expected = currentTag(events, item.kitId);
    const flags = [];
    if (entry.sealMissing) flags.push("Seal missing or broken");
    else if (expected && !sameTag({ color: entry.sealColor, number: entry.sealNumber }, expected, settings.tagNumberMode)) {
      flags.push(`Seal does not match: found ${tagLabel({ color: entry.sealColor, number: entry.sealNumber })}, last applied ${tagLabel(expected)}`);
    }
    entry.expectedSeal = expected ? tagLabel(expected) : "";
    entry.result = flags.length > 0 ? "X" : "OK";
    entry.flags = flags;
    entry.noWorkOrder = true;
    if (flags.length > 0) problems.push({ kitId: item.kitId, kitName: item.kitName, flags });
  }
  return problems;
}

/** Drug boxes alert through the controlled-substance discrepancy alert; other kits through the kit seal alert. */
export async function notifySealProblems(prisma, request, { problems, reference, linkPath }) {
  for (const problem of problems) {
    const kit = await prisma.kit.findFirst({ where: { id: problem.kitId, tenantId: request.tenant?.id } });
    if (!kit) continue;
    await notifyEvent(prisma, {
      tenantId: kit.tenantId,
      actorUserId: request.auth?.userId,
      eventKey: kitSealSettings(kit).drugBox ? "controlled.discrepancy" : "kit.sealProblem",
      title: `Seal problem: ${kit.name}`,
      body: `${reference}: ${problem.flags.join("; ")}`.slice(0, 500),
      linkPath,
    });
  }
}

function wholeNumber(raw, label, { required = false, min = 0 } = {}) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    if (required) throw new PublicError(`Enter ${label}.`);
    return 0;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > MAX_COUNT) throw new PublicError(`${label[0].toUpperCase()}${label.slice(1)} must be a whole number.`);
  return value;
}

function readMoves(raw, label) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .filter((entry) => entry && String(entry.quantity ?? "").trim() !== "" && Number(entry.quantity) !== 0)
    .map((entry) => ({ lotId: text(entry.lotId, 60), quantity: wholeNumber(entry.quantity, `the ${label} quantity`, { required: true, min: 1 }) }));
}

/** Builds and checks one Open and Reseal. Throws PublicError for anything the crew must fix. */
async function buildReseal(prisma, request, tenantId, kit, body, now) {
  const seal = kitSealSettings(kit);
  if (seal.seal !== "tag") throw new PublicError("This kit is not set to Tag seal. Change it on Assets > Kits first.");
  const settings = await loadSettings(prisma, tenantId);
  const openReason = oneOf(body?.openReason, OPEN_REASONS, "");
  if (!openReason) throw new PublicError("Pick why the kit was opened.");
  const events = await kitEvents(prisma, tenantId, [kit.id]);
  const expected = currentTag(events, kit.id);
  const problems = [];

  const sealMissing = body?.sealMissing === true || openReason === SEAL_BROKEN_REASON;
  const foundTag = sealMissing ? { missing: true, color: "", number: "" } : { ...readTag(body?.foundTag, settings, "seal found on the kit"), missing: false };
  if (foundTag.missing) problems.push("Seal was missing or broken when the kit was opened");
  else if (expected && !sameTag(foundTag, expected, settings.tagNumberMode)) {
    problems.push(`Seal found ${tagLabel(foundTag)} does not match the last seal applied, ${tagLabel(expected)}`);
  }

  const today = dateKeyOf(now);
  const warnBefore = dateKeyOf(new Date(now.getTime() + settings.expirationWarningDays * DAY_MS));
  const answers = body?.contents && typeof body.contents === "object" ? body.contents : {};
  const contents = kitContents(kit).map((item) => {
    const raw = answers[item.id] ?? {};
    const used = wholeNumber(raw.used, `how many ${item.label} were used`);
    const counted = wholeNumber(raw.counted, `the count for ${item.label}`, { required: true });
    let expiresOn = "";
    if (item.expires) {
      const date = parseDateOnly(raw.expiresOn, `The expiration for ${item.label}`);
      if (!date && counted > 0) throw new PublicError(`Enter the earliest expiration for ${item.label}.`);
      expiresOn = date ? formatDateOnly(date) : "";
    }
    const flags = [];
    if (counted < item.par) flags.push(`Short ${counted} of ${item.par}`);
    if (expiresOn && expiresOn < today) flags.push(`Expired ${expiresOn}`);
    else if (expiresOn && expiresOn <= warnBefore) flags.push(`Expires ${expiresOn}`);
    return { id: item.id, label: item.label, par: item.par, used, counted, expiresOn, flags };
  });

  let lines = [];
  let wasteReason = "";
  if (seal.drugBox) {
    const controlled = body?.controlled && typeof body.controlled === "object" ? body.controlled : {};
    const given = readMoves(controlled.given, "given");
    const wasted = readMoves(controlled.wasted, "wasted");
    const added = readMoves(controlled.added, "added");
    wasteReason = text(controlled.wasteReason, 1000);
    if (wasted.length > 0 && wasteReason.length < 3) throw new PublicError("Enter the reason for the waste.");
    const lots = await prisma.controlledLot.findMany({ where: { tenantId } });
    const lotsById = new Map(lots.map((lot) => [lot.id, lot]));
    const changes = [];
    for (const [moves, sign] of [[given, -1], [wasted, -1], [added, 1]]) {
      for (const move of moves) {
        const lot = lotsById.get(move.lotId);
        if (!lot) throw new PublicError("Pick a lot for each controlled drug line.");
        if (sign > 0 && !lot.active) throw new PublicError(`Lot ${lot.lotNumber} is turned off.`);
        changes.push({ kitId: kit.id, drugId: lot.drugId, lotId: lot.id, quantity: sign * move.quantity, lotNumber: lot.lotNumber });
      }
    }
    await assertEnoughOnHand(prisma, tenantId, changes);
    const boxLines = await prisma.controlledEventLine.findMany({ where: { tenantId, kitId: kit.id } });
    const totals = new Map();
    for (const entry of onHandFrom([...boxLines, ...changes]).values()) {
      if (entry.kitId === kit.id) totals.set(entry.drugId, (totals.get(entry.drugId) ?? 0) + entry.quantity);
    }
    const drugs = await prisma.controlledDrug.findMany({ where: { tenantId } });
    const counts = controlled.counts && typeof controlled.counts === "object" ? controlled.counts : {};
    const countLines = drugs
      .filter((drug) => drug.active || (totals.get(drug.id) ?? 0) > 0)
      .map((drug) => {
        const counted = wholeNumber(counts[drug.id], `the count for ${drugLabel(drug)}`, { required: true });
        const expectedCount = totals.get(drug.id) ?? 0;
        if (counted !== expectedCount) problems.push(`${drugLabel(drug)}: counted ${counted}, expected ${expectedCount}`);
        return { kitId: kit.id, drugId: drug.id, lotId: null, quantity: 0, expected: expectedCount, counted };
      });
    lines = [...changes.map((line) => ({ kitId: line.kitId, drugId: line.drugId, lotId: line.lotId, quantity: line.quantity })), ...countLines];
  }

  const newTag = readTag(body?.newTag, settings, "new seal");
  if (settings.tagNumberMode !== "off" && ((expected && newTag.number === expected.number) || (!foundTag.missing && newTag.number === foundTag.number))) {
    throw new PublicError("Apply a new seal: that number is the seal that was on the kit.");
  }
  return { seal, settings, openReason, foundTag, contents, lines, wasteReason, newTag, problems };
}

export function register(app, prisma) {
  app.get("/api/kit-seals", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const settings = await loadSettings(prisma, tenantId);
      const kits = await prisma.kit.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: "asc" } });
      const [events, expirations] = await Promise.all([
        kitEvents(prisma, tenantId, kits.map((kit) => kit.id)),
        kitExpirations(prisma, tenantId, kits, { warningDays: settings.expirationWarningDays }),
      ]);
      response.json({
        ok: true,
        data: {
          warningDays: settings.expirationWarningDays,
          numberMode: settings.tagNumberMode,
          kits: kits.map((kit) => {
            const sealTag = currentTag(events, kit.id);
            const mine = expirations.filter((row) => row.kitId === kit.id && row.expiresOn);
            return {
              id: kit.id,
              name: kit.name,
              kitType: kit.kitType,
              locationRef: kit.locationRef,
              ...kitSealSettings(kit),
              lastSealedAt: sealTag ? sealTag.at.toISOString() : null,
              lastSealEvent: sealTag?.eventNumber ?? "",
              nextExpiration: mine[0] ? { label: mine[0].label, expiresOn: mine[0].expiresOn, status: mine[0].status } : null,
              expiringCount: mine.filter((row) => row.status === "soon" || row.status === "expired").length,
            };
          }),
          expirations,
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load kit seals.");
    }
  });

  app.get("/api/kit-seals/:kitId/form", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kit = await loadKit(prisma, tenantId, request.params.kitId);
      const settings = await loadSettings(prisma, tenantId);
      const seal = kitSealSettings(kit);
      const sealTag = currentTag(await kitEvents(prisma, tenantId, [kit.id]), kit.id);
      let controlled = null;
      if (seal.drugBox) {
        const [drugs, lots, lines] = await Promise.all([
          prisma.controlledDrug.findMany({ where: { tenantId } }),
          prisma.controlledLot.findMany({ where: { tenantId } }),
          prisma.controlledEventLine.findMany({ where: { tenantId, kitId: kit.id } }),
        ]);
        const inBox = new Set([...onHandFrom(lines).values()].filter((entry) => entry.quantity > 0).map((entry) => entry.lotId));
        const lotShape = (lot) => ({ id: lot.id, drugId: lot.drugId, lotNumber: lot.lotNumber, expiresOn: formatDateOnly(lot.expiresOn) });
        const heldDrugs = new Set(lots.filter((lot) => inBox.has(lot.id)).map((lot) => lot.drugId));
        controlled = {
          drugs: drugs
            .filter((drug) => drug.active || heldDrugs.has(drug.id))
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
            .map((drug) => ({ id: drug.id, label: drugLabel(drug), unit: drug.unit })),
          lotsInBox: lots.filter((lot) => inBox.has(lot.id)).map(lotShape),
          restockLots: lots.filter((lot) => lot.active).map(lotShape),
        };
      }
      response.json({
        ok: true,
        data: {
          kit: { id: kit.id, name: kit.name, locationRef: kit.locationRef, ...seal },
          numberMode: settings.tagNumberMode,
          warningDays: settings.expirationWarningDays,
          reasons: OPEN_REASONS,
          lastSealedAt: sealTag ? sealTag.at.toISOString() : null,
          lastSealEvent: sealTag?.eventNumber ?? "",
          contents: kitContents(kit),
          controlled,
        },
      });
    } catch (error) {
      if (error instanceof PublicError) {
        response.status(404).json({ ok: false, message: error.message });
        return;
      }
      sendError(response, error, "Could not load the kit.");
    }
  });

  app.post("/api/kit-seals/:kitId/reseal", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const now = new Date();
      const body = request.body ?? {};
      const kit = await loadKit(prisma, tenantId, request.params.kitId);
      const built = await buildReseal(prisma, request, tenantId, kit, body, now);
      if (built.problems.length > 0) {
        const list = body.explanations ?? {};
        const missing = !text(list.signer, 2000) || (built.seal.signers === 2 && !text(list.witness, 2000));
        if (missing) {
          response.status(400).json({
            ok: false,
            code: "EXPLAIN",
            message: built.seal.signers === 2 ? "Something does not match. Both signers must explain before signing." : "Something does not match. Explain before signing.",
            problems: built.problems,
          });
          return;
        }
      }
      const signatures = await checkSigners(prisma, request, tenantId, built.settings, body.signers, {
        count: built.seal.signers,
        permission: built.seal.drugBox ? "controlled.sign" : "inventory.complete",
        checkLevels: built.seal.drugBox,
      });
      const explanations =
        built.problems.length > 0
          ? signatures.map((signature, index) => {
              const value = text(index === 0 ? body.explanations?.signer : body.explanations?.witness, 2000);
              if (value.length < 5) throw new PublicError(`${signature.signerName} must explain what does not match.`);
              return { userId: signature.userId, signerName: signature.signerName, text: value };
            })
          : [];
      const row = await writeEvent(
        prisma,
        tenantId,
        actorOf(request),
        now,
        {
          eventType: "reseal",
          kitId: kit.id,
          occurredAt: now,
          tagNumber: built.newTag.number,
          tagColor: built.newTag.color,
          flagged: built.problems.length > 0,
          detailsJson: {
            openReason: built.openReason,
            notes: text(body.notes, 2000),
            incidentNumber: text(body.incidentNumber, 60),
            reason: built.wasteReason,
            foundTag: built.foundTag,
            contents: built.contents,
            problems: built.problems,
            explanations,
          },
        },
        built.lines,
        signatures,
        built.seal.drugBox ? "CS" : "KIT",
      );
      if (built.problems.length > 0) {
        await notifySealProblems(prisma, request, {
          problems: [{ kitId: kit.id, flags: built.problems }],
          reference: row.eventNumber,
          linkPath: "/assets/kits?tab=seals",
        });
      }
      response.status(201).json({
        ok: true,
        data: {
          id: row.id,
          eventNumber: row.eventNumber,
          flagged: built.problems.length > 0,
          problems: built.problems,
          restock: built.contents.filter((entry) => entry.flags.length > 0).map((entry) => `${entry.label}: ${entry.flags.join(", ")}`),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not save the reseal.");
    }
  });

  // The second signers for this kit: people who may sign it (controlled.sign and the allowed EMS levels for a drug box).
  app.get("/api/kit-seals/:kitId/signers", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kit = await loadKit(prisma, tenantId, request.params.kitId);
      const drugBox = kitSealSettings(kit).drugBox;
      const settings = await loadSettings(prisma, tenantId);
      const access = await whoHasAccess(prisma, tenantId, drugBox ? "controlled.sign" : "inventory.complete");
      const allowed = access.filter((entry) => entry.hasAccess && entry.userId !== request.auth?.userId);
      const details = await prisma.personnelDetails.findMany({ where: { tenantId, userId: { in: allowed.map((entry) => entry.userId) } } });
      const byUser = new Map(details.map((row) => [row.userId, row]));
      const signers = allowed
        .map((entry) => {
          const row = byUser.get(entry.userId);
          const name = [row?.firstName, row?.lastName].map((part) => text(part, 100)).filter(Boolean).join(" ");
          return { userId: entry.userId, name: name || entry.username, emsLevel: text(row?.emsLevel, 20) };
        })
        .filter((signer) => !drugBox || settings.signerLevels.length === 0 || settings.signerLevels.includes(signer.emsLevel))
        .sort((a, b) => a.name.localeCompare(b.name));
      response.json({ ok: true, data: signers });
    } catch (error) {
      if (error instanceof PublicError) {
        response.status(404).json({ ok: false, message: error.message });
        return;
      }
      sendError(response, error, "Could not load signers.");
    }
  });

  app.get("/api/kit-seals/:kitId/history", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kit = await loadKit(prisma, tenantId, request.params.kitId);
      if (kitSealSettings(kit).drugBox && !(await hasPermission(prisma, request, "controlled.sign"))) {
        response.status(403).json({ ok: false, message: "Viewing a drug box's history needs the Sign controlled-substance counts permission." });
        return;
      }
      const rows = (await loadEventsWithParts(prisma, tenantId)).filter((row) => row.kitId === kit.id || row.toKitId === kit.id);
      const parts = await lookups(prisma, tenantId);
      response.json({ ok: true, data: rows.slice(0, 200).map((row) => serializeEvent(row, parts)) });
    } catch (error) {
      if (error instanceof PublicError) {
        response.status(404).json({ ok: false, message: error.message });
        return;
      }
      sendError(response, error, "Could not load the kit history.");
    }
  });
}
