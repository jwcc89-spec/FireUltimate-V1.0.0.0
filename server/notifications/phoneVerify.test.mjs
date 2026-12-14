import assert from "node:assert/strict";
import test from "node:test";
import { checkPhoneCode, sendPhoneCode } from "./phoneVerify.mjs";

function fakePrisma({ phone = "+18155550142", smsFromNumber = "+18155550100", used = 0, limit = 500 } = {}) {
  const state = { verification: null, details: { tenantId: "t1", userId: "u1", phone, phoneVerifiedAt: null }, outbound: [] };
  return {
    state,
    personnelDetails: {
      findUnique: async () => state.details,
      update: async ({ data }) => Object.assign(state.details, data),
    },
    tenantMessagingSettings: { findUnique: async () => (smsFromNumber ? { smsFromNumber, monthlyTextLimit: limit } : null) },
    phoneVerification: {
      findUnique: async () => state.verification,
      upsert: async ({ create, update }) => { state.verification = state.verification ? { ...state.verification, ...update } : { ...create }; },
      update: async ({ data }) => { if (data.attempts?.increment) state.verification.attempts += data.attempts.increment; },
      deleteMany: async () => { state.verification = null; },
    },
    outboundMessage: { count: async () => used, create: async ({ data }) => state.outbound.push(data) },
  };
}

const ids = { tenantId: "t1", userId: "u1" };
const now = new Date("2026-12-09T12:00:00Z");

test("a code is texted, stored only as a hash, and confirms the phone", async () => {
  const prisma = fakePrisma();
  let sent;
  await sendPhoneCode(prisma, ids, { now, codeFactory: () => "123456", send: async (args) => { sent = args; return { ok: true, mode: "live" }; } });
  assert.match(sent.body, /123456/);
  assert.notEqual(prisma.state.verification.codeHash, "123456");
  assert.equal(prisma.state.outbound[0].body, "(code not stored)");
  await assert.rejects(checkPhoneCode(prisma, { ...ids, code: "000000" }, { now }), /not right/);
  assert.equal(prisma.state.verification.attempts, 1);
  await checkPhoneCode(prisma, { ...ids, code: "123456" }, { now });
  assert.ok(prisma.state.details.phoneVerifiedAt);
  assert.equal(prisma.state.verification, null);
});

test("codes expire after 10 minutes and lock after 5 wrong tries", async () => {
  const prisma = fakePrisma();
  await sendPhoneCode(prisma, ids, { now, codeFactory: () => "123456", send: async () => ({ ok: true, mode: "log" }) });
  await assert.rejects(checkPhoneCode(prisma, { ...ids, code: "123456" }, { now: new Date(now.getTime() + 11 * 60_000) }), /expired/);
  await sendPhoneCode(prisma, ids, { now, codeFactory: () => "123456", send: async () => ({ ok: true, mode: "log" }) });
  for (let i = 0; i < 5; i += 1) await assert.rejects(checkPhoneCode(prisma, { ...ids, code: "999999" }, { now }), /not right/);
  await assert.rejects(checkPhoneCode(prisma, { ...ids, code: "123456" }, { now }), /Too many/);
});

test("no phone, no department texting, or the monthly limit all stop the send", async () => {
  const send = async () => ({ ok: true });
  await assert.rejects(sendPhoneCode(fakePrisma({ phone: "" }), ids, { now, send }), /mobile phone/);
  await assert.rejects(sendPhoneCode(fakePrisma({ smsFromNumber: "" }), ids, { now, send }), /not turned on/);
  await assert.rejects(sendPhoneCode(fakePrisma({ used: 500, limit: 500 }), ids, { now, send }), /monthly text limit/);
});

test("a changed phone number invalidates the code", async () => {
  const prisma = fakePrisma();
  await sendPhoneCode(prisma, ids, { now, codeFactory: () => "123456", send: async () => ({ ok: true, mode: "log" }) });
  prisma.state.details.phone = "+18155550999";
  await assert.rejects(checkPhoneCode(prisma, { ...ids, code: "123456" }, { now }), /changed/);
});
