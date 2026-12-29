import assert from "node:assert/strict";
import test from "node:test";
import { permissionForRequest } from "../auth/permissions.mjs";
import { scanKitExpirations } from "../notifications/kitExpirationScan.mjs";
import { startServer } from "./controlledTestKit.mjs";
import { compareSealAnswers, scoreSealAnswer, sealedKitSections } from "./kitSeals.mjs";
import { scoreAnswer } from "./inspections.mjs";

const ONE = { pin: "2468" };
const TWO = { pin: "2468", witnessUserId: "cara", witnessPin: "2468" };

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const JUMP_CONTENTS = [
  { id: "epi", label: "Epinephrine 1 mg", par: 2, expires: true },
  { id: "gauze", label: "Gauze 4x4", par: 5, expires: false },
];

test("sealed kit: settings, Open and Reseal with one signer, seal row on rig checks, expirations", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const created = await call("POST", "/api/checklists/kits", {
      body: { name: "Amb1 Jump Bag", locationRef: "M1", contents: JUMP_CONTENTS },
    });
    const kitId = created.json.data.id;
    assert.equal(created.json.data.seal, "none");
    assert.equal(created.json.data.signers, 1);

    const reseal = (overrides = {}) =>
      call("POST", `/api/kit-seals/${kitId}/reseal`, {
        user: "bob",
        role: "user",
        body: {
          openReason: "Used a medication or item",
          foundTag: { color: "red", number: "100" },
          contents: { epi: { used: 1, counted: 2, expiresOn: daysFromNow(10) }, gauze: { counted: 5 } },
          newTag: { color: "green", number: "200" },
          signers: ONE,
          ...overrides,
        },
      });

    assert.match((await reseal()).json.message, /not set to Tag seal/);
    const updated = await call("PATCH", `/api/checklists/kits/${kitId}`, {
      body: { name: "Amb1 Jump Bag", locationRef: "M1", contents: JUMP_CONTENTS, seal: "tag", signers: 1 },
    });
    assert.equal(updated.json.data.seal, "tag");

    assert.match((await reseal({ openReason: "Because" })).json.message, /why the kit was opened/);
    assert.match((await reseal({ contents: { epi: { counted: 2, expiresOn: daysFromNow(10) } } })).json.message, /count for Gauze/);
    assert.match((await reseal({ contents: { epi: { counted: 2 }, gauze: { counted: 5 } } })).json.message, /earliest expiration for Epinephrine/);
    assert.match((await reseal({ newTag: { color: "green", number: "100" } })).json.message, /Apply a new seal/);
    assert.match((await reseal({ signers: { pin: "1111" } })).json.message, /PIN/);

    const first = await reseal();
    assert.equal(first.status, 201, JSON.stringify(first.json));
    assert.match(first.json.data.eventNumber, /^KIT-\d{2}-0001$/);
    assert.equal(first.json.data.flagged, false, "no seal on record yet, so nothing to compare");
    assert.deepEqual(first.json.data.restock, [`Epinephrine 1 mg: Expires ${daysFromNow(10)}`]);
    assert.equal(prisma.tables.controlledSignature.length, 1, "this kit needs one signer");

    // The rig check shows a Seal row only, and never the seal on record.
    const kit = prisma.tables.kit.find((row) => row.id === kitId);
    const sections = await sealedKitSections(prisma, "tenantA", [kit]);
    const item = sections.get(kitId).items[0];
    assert.equal(sections.get(kitId).items.length, 1);
    assert.equal(item.type, "kitSeal");
    assert.equal(JSON.stringify(sections.get(kitId)).includes("200"), false, "the expected seal is not sent");
    assert.deepEqual(item.expiring, [{ label: "Epinephrine 1 mg", expiresOn: daysFromNow(10), status: "soon" }]);

    assert.equal(scoreAnswer(item, { sealColor: "green" }), null, "a number is required");
    const missing = scoreAnswer(item, { sealMissing: true });
    assert.equal(missing.result, "X");
    assert.equal(missing.noWorkOrder, true, "a seal problem never files a work order");

    const results = {
      match: scoreSealAnswer(item, { sealColor: "green", sealNumber: "200" }),
      wrong: scoreSealAnswer(item, { sealColor: "blue", sealNumber: "5" }),
    };
    const problems = await compareSealAnswers(prisma, "tenantA", results, [
      { ...item, id: "match" },
      { ...item, id: "wrong" },
    ]);
    assert.equal(results.match.result, "OK");
    assert.equal(results.wrong.result, "X");
    assert.match(results.wrong.flags[0], /found Blue 5, last applied Green 200/);
    assert.equal(problems.length, 1);
    assert.equal((await compareSealAnswers(prisma, "tenantB", { wrong: { ...results.wrong } }, [{ ...item, id: "wrong" }]))[0], undefined, "another tenant's seal history is not used");

    // Picking "Seal found broken or missing" needs no found seal; it is treated as missing and must be explained.
    const broken = await reseal({ openReason: "Seal found broken or missing", foundTag: undefined, newTag: { color: "red", number: "250" } });
    assert.equal(broken.json.code, "EXPLAIN");
    assert.match(broken.json.problems[0], /missing or broken/);

    // A mismatched seal on the next reseal needs an explanation, then saves flagged.
    const mismatch = await reseal({ foundTag: { color: "blue", number: "999" }, newTag: { color: "red", number: "300" } });
    assert.equal(mismatch.status, 400);
    assert.equal(mismatch.json.code, "EXPLAIN");
    assert.match(mismatch.json.problems[0], /does not match the last seal applied, Green 200/);
    const explained = await reseal({
      foundTag: { color: "blue", number: "999" },
      newTag: { color: "red", number: "300" },
      explanations: { signer: "Seal was replaced at the hospital." },
    });
    assert.equal(explained.status, 201, JSON.stringify(explained.json));
    assert.equal(explained.json.data.flagged, true);
    assert.match(explained.json.data.eventNumber, /^KIT-\d{2}-0002$/);

    const overview = await call("GET", "/api/kit-seals", { user: "bob", role: "user" });
    const row = overview.json.data.kits.find((entry) => entry.id === kitId);
    assert.equal(row.seal, "tag");
    assert.equal(row.lastSealEvent, explained.json.data.eventNumber);
    assert.equal(row.expiringCount, 1);
    assert.equal(overview.json.data.warningDays, 30);
    assert.deepEqual(
      overview.json.data.expirations.map((entry) => [entry.label, entry.status]),
      [["Epinephrine 1 mg", "soon"]],
    );

    const history = await call("GET", `/api/kit-seals/${kitId}/history`);
    assert.equal(history.json.data.length, 2);
    assert.equal(history.json.data[0].contents.length, 2);

    // KIT- reseals stay out of the controlled-substance event log.
    const log = await call("GET", "/api/controlled/events");
    assert.equal(log.json.data.some((entry) => entry.eventNumber.startsWith("KIT-")), false);

    // Another tenant cannot see or reseal this kit.
    assert.equal((await call("GET", `/api/kit-seals/${kitId}/form`, { tenant: "tenantB", user: "dan" })).status, 404);
    const foreign = await call("POST", `/api/kit-seals/${kitId}/reseal`, { tenant: "tenantB", user: "dan", body: { openReason: "Restock" } });
    assert.match(foreign.json.message, /kit was not found/);
    assert.equal((await call("GET", "/api/kit-seals", { tenant: "tenantB", user: "dan" })).json.data.kits.length, 0);

    // The expiration scan runs without throwing; with no alert rule set nobody is notified.
    assert.deepEqual(await scanKitExpirations(prisma), { sent: 0 });
  } finally {
    await close();
  }
});

test("drug box reseal: two signers, controlled moves and counts, CS numbering", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const drugs = await call("GET", "/api/controlled/drugs");
    const fentanyl = drugs.json.data[0];
    for (const drug of drugs.json.data.slice(1)) {
      await call("PATCH", `/api/controlled/drugs/${drug.id}`, { body: { ...drug, active: false } });
    }
    const kit = await call("POST", "/api/checklists/kits", {
      body: { name: "Amb1 Drug Box", locationRef: "M1", seal: "tag", signers: 1, contents: [{ id: "d50", label: "D50", par: 1, expires: true }] },
    });
    const boxId = kit.json.data.id;
    await call("PUT", `/api/controlled/drug-boxes/${boxId}`, { body: { drugBox: true } });
    const form0 = await call("GET", `/api/kit-seals/${boxId}/form`);
    assert.equal(form0.json.data.kit.signers, 2, "a drug box always needs two signers");

    const received = await call("POST", "/api/controlled/events", {
      body: {
        eventType: "receive",
        kitId: boxId,
        tag: { color: "red", number: "1001" },
        lines: [{ drugId: fentanyl.id, lotNumber: "FEN-A", expiresOn: daysFromNow(400), quantity: 5 }],
        signers: TWO,
      },
    });
    assert.equal(received.status, 201);
    const lotId = prisma.tables.controlledLot[0].id;

    const form = await call("GET", `/api/kit-seals/${boxId}/form`);
    assert.equal(form.json.data.controlled.drugs.length, 1);
    assert.equal(form.json.data.controlled.lotsInBox[0].id, lotId);

    const reseal = (overrides = {}) =>
      call("POST", `/api/kit-seals/${boxId}/reseal`, {
        body: {
          openReason: "Used a medication or item",
          foundTag: { color: "red", number: "1001" },
          contents: { d50: { counted: 1, expiresOn: daysFromNow(200) } },
          controlled: { given: [{ lotId, quantity: 1 }], counts: { [fentanyl.id]: 4 } },
          newTag: { color: "blue", number: "1002" },
          incidentNumber: "26-001",
          signers: TWO,
          ...overrides,
        },
      });

    assert.match((await reseal({ signers: ONE })).json.message, /second signer/i);
    assert.match((await reseal({ controlled: { given: [{ lotId, quantity: 9 }], counts: { [fentanyl.id]: 0 } } })).json.message, /on hand|enough|only/i);
    const off = await reseal({ controlled: { given: [{ lotId, quantity: 1 }], counts: { [fentanyl.id]: 3 } } });
    assert.equal(off.json.code, "EXPLAIN");
    assert.match(off.json.problems[0], /counted 3, expected 4/);
    assert.match(off.json.message, /Both signers/);

    const saved = await reseal();
    assert.equal(saved.status, 201, JSON.stringify(saved.json));
    assert.match(saved.json.data.eventNumber, /^CS-\d{2}-0002$/);
    assert.equal(saved.json.data.flagged, false);

    const box = await call("GET", `/api/controlled/boxes/${boxId}`);
    assert.equal(box.json.data.drugs.find((drug) => drug.id === fentanyl.id).onHand, 4);

    const expirations = (await call("GET", "/api/kit-seals")).json.data.expirations;
    assert.ok(expirations.some((entry) => entry.controlled && entry.label.includes("FEN-A (4)")));
    assert.ok(expirations.some((entry) => entry.label === "D50" && entry.status === "ok"));

    assert.equal((await call("GET", `/api/kit-seals/${boxId}/history`, { user: "bob", role: "user" })).status, 200);
  } finally {
    await close();
  }
});

test("the Drug box flag saves in the same request as the kit", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const body = { name: "Amb2 Drug Box", locationRef: "M2", seal: "tag", signers: 1, contents: [], drugBox: true };
    const refused = await call("POST", "/api/checklists/kits", { user: "bob", role: "user", body });
    assert.equal(refused.status, 403);
    assert.equal(prisma.tables.kit.length, 0, "a refused save leaves no kit behind, so saving again cannot duplicate it");

    const created = await call("POST", "/api/checklists/kits", { body });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.equal(created.json.data.drugBox, true);
    assert.equal(created.json.data.signers, 2);
    assert.equal(prisma.tables.kit.length, 1);
    const kitId = created.json.data.id;

    // Leaving the flag out, or sending it unchanged without controlled.manage, keeps it.
    const { drugBox: _drugBox, ...withoutFlag } = body;
    assert.equal((await call("PATCH", `/api/checklists/kits/${kitId}`, { body: withoutFlag })).json.data.drugBox, true);
    assert.equal((await call("PATCH", `/api/checklists/kits/${kitId}`, { user: "bob", role: "user", body })).status, 200);
    const unflagged = { ...body, name: "Renamed", drugBox: false };
    assert.equal((await call("PATCH", `/api/checklists/kits/${kitId}`, { user: "bob", role: "user", body: unflagged })).status, 403);
    assert.equal(prisma.tables.kit[0].name, "Amb2 Drug Box");

    // A box that still holds drugs cannot be unflagged, and nothing else on the kit is saved.
    prisma.tables.controlledEventLine.push({ id: "line1", tenantId: "tenantA", kitId, drugId: "d1", lotId: "l1", quantity: 2 });
    const holding = await call("PATCH", `/api/checklists/kits/${kitId}`, { body: unflagged });
    assert.equal(holding.status, 400);
    assert.match(holding.json.message, /still holds controlled drugs/);
    assert.equal(prisma.tables.kit[0].name, "Amb2 Drug Box");
    prisma.tables.controlledEventLine.length = 0;
    assert.equal((await call("PATCH", `/api/checklists/kits/${kitId}`, { body: unflagged })).json.data.drugBox, false);

    assert.equal((await call("PATCH", `/api/checklists/kits/${kitId}`, { tenant: "tenantB", user: "dan", body })).status, 404);
    assert.equal(prisma.tables.kit[0].detailsJson.drugBox, false);
  } finally {
    await close();
  }
});

test("kit seal routes map to the right permissions", () => {
  assert.equal(permissionForRequest("GET", "/api/kit-seals"), "page.kits.view");
  assert.equal(permissionForRequest("GET", "/api/kit-seals/k1/form"), "page.kits.view");
  assert.equal(permissionForRequest("GET", "/api/kit-seals/k1/history"), "page.kits.view");
  assert.equal(permissionForRequest("POST", "/api/kit-seals/k1/reseal"), "inventory.complete");
});
