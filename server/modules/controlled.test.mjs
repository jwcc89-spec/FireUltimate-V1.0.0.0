import assert from "node:assert/strict";
import test from "node:test";
import { permissionForRequest } from "../auth/permissions.mjs";
import { startServer } from "./controlledTestKit.mjs";

const SIGNED = { pin: "2468", witnessUserId: "cara", witnessPin: "2468" };
const TAG = { color: "red", number: "1001" };

async function makeBox(call, name, tenant = "tenantA", user = "alice") {
  const kit = await call("POST", "/api/checklists/kits", { tenant, user, body: { name, locationRef: "M1" } });
  const flagged = await call("PUT", `/api/controlled/drug-boxes/${kit.json.data.id}`, { tenant, user, body: { drugBox: true } });
  assert.equal(flagged.status, 200);
  return kit.json.data.id;
}

test("controlled substances: two signers, ledger on-hand, counts, discrepancies and corrections", async () => {
  const { prisma, call, close } = await startServer();
  try {
    const drugs = await call("GET", "/api/controlled/drugs");
    assert.deepEqual(drugs.json.data.map((drug) => drug.name), ["Fentanyl", "Ketamine", "Morphine", "Versed (Midazolam)"]);
    const fentanyl = drugs.json.data[0];
    for (const drug of drugs.json.data.slice(1)) {
      await call("PATCH", `/api/controlled/drugs/${drug.id}`, { body: { ...drug, active: false } });
    }

    const box1 = await makeBox(call, "Drug Box 1");
    const box2 = await makeBox(call, "Drug Box 2");

    // Editing the kit on the Kits page keeps the drug-box flag.
    await call("PATCH", `/api/checklists/kits/${box1}`, { body: { name: "Drug Box 1", locationRef: "M1", notes: "Top shelf" } });
    assert.equal(prisma.tables.kit.find((kit) => kit.id === box1).detailsJson.drugBox, true);

    const receive = (overrides = {}) =>
      call("POST", "/api/controlled/events", {
        body: {
          eventType: "receive",
          kitId: box1,
          tag: TAG,
          lines: [{ drugId: fentanyl.id, lotNumber: "FEN-A", expiresOn: "2030-01-31", quantity: 5 }],
          signers: SIGNED,
          ...overrides,
        },
      });

    assert.match((await receive({ signers: { ...SIGNED, witnessUserId: "alice" } })).json.message, /different person/);
    assert.match((await receive({ signers: { ...SIGNED, witnessPin: "1357" } })).json.message, /second signer's PIN is not right/);
    assert.match((await receive({ signers: { ...SIGNED, witnessUserId: "dan" } })).json.message, /not found/);
    assert.match((await receive({ tag: { color: "pink", number: "1" } })).json.message, /seal tag color/);
    assert.match((await receive({ tag: { color: "red" } })).json.message, /seal tag number/);
    assert.equal(prisma.tables.controlledLot.length, 0, "a failed signing leaves no lot behind");

    const received = await receive();
    assert.equal(received.status, 201);
    assert.match(received.json.data.eventNumber, /^CS-\d{2}-0001$/);
    assert.equal(prisma.tables.controlledSignature.length, 2);
    assert.equal(prisma.tables.controlledSignature[0].signerName, "ALICE Medic");
    assert.equal(prisma.tables.controlledSignature[1].emsLevel, "9925007");
    assert.equal(JSON.stringify(prisma.tables.controlledSignature).includes("2468"), false, "PINs are never stored");

    let overview = await call("GET", "/api/controlled/overview");
    let row = overview.json.data.boxes.find((box) => box.id === box1);
    assert.equal(row.onHand[fentanyl.id], 5);
    assert.equal(row.status, "never");
    assert.deepEqual(row.tag, { number: "1001", color: "red" });

    // A matching count is clean.
    const goodCount = await call("POST", "/api/controlled/counts", {
      body: { kitId: box1, counts: { [fentanyl.id]: 5 }, tag: TAG, signers: SIGNED },
    });
    assert.equal(goodCount.status, 201);
    assert.equal(goodCount.json.data.flagged, false);
    overview = await call("GET", "/api/controlled/overview");
    assert.equal(overview.json.data.boxes.find((box) => box.id === box1).status, "ok");

    // A short count and a changed tag need both explanations, then save flagged.
    const preview = await call("POST", "/api/controlled/counts/preview", {
      body: { kitId: box1, counts: { [fentanyl.id]: 4 }, tag: { color: "blue", number: "2002" } },
    });
    assert.equal(preview.json.data.problems.length, 2);
    const unexplained = await call("POST", "/api/controlled/counts", {
      body: { kitId: box1, counts: { [fentanyl.id]: 4 }, tag: { color: "blue", number: "2002" }, signers: SIGNED },
    });
    assert.equal(unexplained.status, 400);
    assert.equal(unexplained.json.code, "EXPLAIN");
    const flagged = await call("POST", "/api/controlled/counts", {
      body: {
        kitId: box1,
        counts: { [fentanyl.id]: 4 },
        tag: { color: "blue", number: "2002" },
        explanations: { signer: "Vial broke on the shelf", witness: "Saw the broken vial" },
        signers: SIGNED,
      },
    });
    assert.equal(flagged.json.data.flagged, true);
    const flaggedRow = prisma.tables.controlledEvent.find((event) => event.id === flagged.json.data.id);
    assert.equal(flaggedRow.detailsJson.explanations.length, 2);
    assert.equal(flaggedRow.flagged, true);
    const missingCount = await call("POST", "/api/controlled/counts/preview", { body: { kitId: box1, counts: {}, tag: TAG } });
    assert.match(missingCount.json.message, /count for Fentanyl/);

    // Moving drugs out checks on-hand, and transfers write both boxes.
    const lotId = prisma.tables.controlledLot[0].id;
    const tooMany = await call("POST", "/api/controlled/events", {
      body: { eventType: "administer", kitId: box1, tag: TAG, lines: [{ lotId, quantity: 9 }], signers: SIGNED },
    });
    assert.match(tooMany.json.message, /Not enough of lot FEN-A/);
    const noReason = await call("POST", "/api/controlled/events", {
      body: { eventType: "waste", kitId: box1, tag: TAG, lines: [{ lotId, quantity: 1 }], signers: SIGNED },
    });
    assert.match(noReason.json.message, /reason for the waste/);
    const transfer = await call("POST", "/api/controlled/events", {
      body: {
        eventType: "transfer",
        kitId: box1,
        toKitId: box2,
        tag: { color: "green", number: "3003" },
        toTag: { color: "yellow", number: "4004" },
        lines: [{ lotId, quantity: 2 }],
        signers: SIGNED,
      },
    });
    assert.equal(transfer.status, 201);
    overview = await call("GET", "/api/controlled/overview");
    assert.equal(overview.json.data.boxes.find((box) => box.id === box1).onHand[fentanyl.id], 3);
    assert.equal(overview.json.data.boxes.find((box) => box.id === box2).onHand[fentanyl.id], 2);
    assert.deepEqual(overview.json.data.boxes.find((box) => box.id === box2).tag, { number: "4004", color: "yellow" });

    // The new tag from the transfer is expected at the next count, so no tag problem.
    const afterTransfer = await call("POST", "/api/controlled/counts/preview", {
      body: { kitId: box1, counts: { [fentanyl.id]: 3 }, tag: { color: "green", number: "3003" } },
    });
    assert.deepEqual(afterTransfer.json.data.problems, []);

    // Corrections reverse an event once; counts cannot be reversed.
    const correction = await call("POST", "/api/controlled/events", {
      body: { eventType: "correction", reversesEventId: transfer.json.data.id, reason: "Wrong box picked", signers: SIGNED },
    });
    assert.equal(correction.status, 201);
    overview = await call("GET", "/api/controlled/overview");
    assert.equal(overview.json.data.boxes.find((box) => box.id === box1).onHand[fentanyl.id], 5);
    assert.equal(overview.json.data.boxes.find((box) => box.id === box2).onHand[fentanyl.id] ?? 0, 0);
    const again = await call("POST", "/api/controlled/events", {
      body: { eventType: "correction", reversesEventId: transfer.json.data.id, reason: "Again", signers: SIGNED },
    });
    assert.match(again.json.message, /already corrected/);
    const countFix = await call("POST", "/api/controlled/events", {
      body: { eventType: "correction", reversesEventId: goodCount.json.data.id, reason: "Counted wrong", signers: SIGNED },
    });
    assert.match(countFix.json.message, /cannot be reversed/);

    const log = await call("GET", `/api/controlled/events?kitId=${box2}`);
    assert.deepEqual(log.json.data.map((event) => event.eventType).sort(), ["correction", "transfer"]);
    assert.equal(log.json.data.find((event) => event.eventType === "transfer").reversedByEventNumber, correction.json.data.eventNumber);
    const report = await call("GET", "/api/controlled/reports/on-hand");
    assert.deepEqual(report.json.data.rows.map((entry) => [entry.kitName, entry.lotNumber, entry.onHand]), [["Drug Box 1", "FEN-A", 5]]);

    // A box that still holds drugs cannot stop being a drug box.
    const unflag = await call("PUT", `/api/controlled/drug-boxes/${box1}`, { body: { drugBox: false } });
    assert.match(unflag.json.message, /still holds/);

    // The ledger has no edit or delete routes.
    const eventId = goodCount.json.data.id;
    for (const method of ["PATCH", "PUT", "DELETE"]) {
      const attempt = await call(method, `/api/controlled/events/${eventId}`, { body: {} });
      assert.equal(attempt.status, 404, `${method} on an event must not exist`);
    }
    const lot = await call("PATCH", `/api/controlled/lots/${lotId}`, { body: { lotNumber: "FEN-B", expiresOn: "2030-01-31" } });
    assert.match(lot.json.message, /already on the ledger/);

    // Another department sees none of it.
    const otherBox = await call("GET", `/api/controlled/boxes/${box1}`, { tenant: "tenantB", user: "dan" });
    assert.equal(otherBox.status, 404);
    const otherLog = await call("GET", "/api/controlled/events", { tenant: "tenantB", user: "dan" });
    assert.deepEqual(otherLog.json.data, []);
    const otherDrugs = await call("GET", "/api/controlled/drugs", { tenant: "tenantB", user: "dan" });
    assert.equal(otherDrugs.json.data.every((drug) => drug.active), true);
  } finally {
    await close();
  }
});

test("controlled substance settings: EMS levels limit signers and the tag number can be turned off", async () => {
  const { call, close } = await startServer();
  try {
    const box = await makeBox(call, "Drug Box 1");
    const drugs = await call("GET", "/api/controlled/drugs");
    const settings = await call("PUT", "/api/controlled/settings", {
      body: { countFrequency: "12h", tagNumberMode: "off", signerLevels: ["9925007"], expirationWarningDays: 45 },
    });
    assert.equal(settings.json.data.countFrequency, "12h");
    assert.match((await call("PUT", "/api/controlled/settings", { body: { countFrequency: "hourly", tagNumberMode: "off", signerLevels: [], expirationWarningDays: 1 } })).json.message, /how often/);

    const signers = await call("GET", "/api/controlled/signers");
    assert.deepEqual(signers.json.data.map((signer) => signer.userId), ["cara"], "bob is an EMT, not on the allowed list");

    const counts = Object.fromEntries(drugs.json.data.map((drug) => [drug.id, 0]));
    const emt = await call("POST", "/api/controlled/counts", {
      body: { kitId: box, counts, tag: { color: "purple" }, signers: { ...SIGNED, witnessUserId: "bob" } },
    });
    assert.match(emt.json.message, /EMS level/);
    const saved = await call("POST", "/api/controlled/counts", {
      body: { kitId: box, counts, tag: { color: "purple", number: "ignored" }, signers: SIGNED },
    });
    assert.equal(saved.status, 201);
    const detail = await call("GET", `/api/controlled/boxes/${box}`);
    assert.deepEqual([detail.json.data.tag.color, detail.json.data.tag.number], ["purple", ""]);
  } finally {
    await close();
  }
});

test("controlled substance routes map to the right permissions", () => {
  const check = (method, path) => permissionForRequest(method, path);
  assert.equal(check("GET", "/api/controlled/overview"), "page.controlledSubstances.view");
  assert.equal(check("GET", "/api/controlled/boxes/k1"), "page.controlledSubstances.view");
  assert.equal(check("POST", "/api/controlled/counts"), "controlled.sign");
  assert.equal(check("POST", "/api/controlled/counts/preview"), "controlled.sign");
  assert.equal(check("POST", "/api/controlled/events"), "controlled.sign");
  assert.equal(check("GET", "/api/controlled/events"), "controlled.sign");
  assert.equal(check("POST", "/api/controlled/drugs"), "controlled.manage");
  assert.equal(check("PATCH", "/api/controlled/lots/l1"), "controlled.manage");
  assert.equal(check("PUT", "/api/controlled/drug-boxes/k1"), "controlled.manage");
  assert.equal(check("GET", "/api/controlled/drug-boxes"), "controlled.manage");
  assert.equal(check("PUT", "/api/controlled/settings"), "controlled.manage");
  assert.equal(check("GET", "/api/controlled/reports/on-hand"), "controlled.manage");
  assert.equal(check("DELETE", "/api/controlled/events/e1"), "controlled.manage");
});
