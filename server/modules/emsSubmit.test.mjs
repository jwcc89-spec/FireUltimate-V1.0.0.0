import assert from "node:assert/strict";
import test from "node:test";
import {
  accountFor,
  cleanSubmission,
  outcomeFor,
  parseWsResponse,
  processSubmissionsOnce,
  queryLimitEnvelope,
  queueLockedChart,
  readSubmitMode,
  resetSweepForTests,
  sendSubmission,
  submitDataEnvelope,
} from "./emsSubmit.mjs";

const ACCOUNTS = JSON.stringify({ ciems: { username: "IL-0000-a", password: "p<w>&d", organization: "0000" } });
const LIVE = { IDPH_NEMSIS_MODE: "live", IDPH_NEMSIS_URL: "https://state.example.test/ws/", IDPH_NEMSIS_ACCOUNTS: ACCOUNTS };
const ON = { enabled: true, startDate: "2026-12-01" };

function matches(row, where = {}) {
  return Object.entries(where).every(([key, rule]) => {
    if (key === "NOT") return !matches(row, rule);
    const value = row[key];
    if (rule && typeof rule === "object" && !(rule instanceof Date)) {
      if ("in" in rule) return rule.in.includes(value);
      if ("lte" in rule) return value !== null && value !== undefined && new Date(value) <= new Date(rule.lte);
      if ("gte" in rule) return value !== null && value !== undefined && new Date(value) >= new Date(rule.gte);
    }
    return value === rule;
  });
}

function fakePrisma() {
  let seq = 0;
  const tables = {
    tenant: [
      { id: "tA", slug: "ciems" },
      { id: "tB", slug: "other" },
    ],
    emsReport: [],
    emsSubmission: [],
  };
  const model = (name) => ({
    findUnique: async ({ where }) => tables[name].find((row) => matches(row, where)) ?? null,
    findFirst: async ({ where }) => tables[name].find((row) => matches(row, where)) ?? null,
    findMany: async ({ where, take } = {}) => tables[name].filter((row) => matches(row, where)).slice(0, take ?? Infinity),
    create: async ({ data }) => {
      const row = { id: `${name}-${++seq}`, attempts: 0, fileHash: "", requestHandle: "", responseCode: "", responseSummary: "", createdAt: new Date(Date.now() + seq), ...data };
      tables[name].push(row);
      return row;
    },
    update: async ({ where, data }) => {
      const row = tables[name].find((entry) => entry.id === where.id);
      Object.assign(row, data);
      return row;
    },
  });
  return { tables, tenant: model("tenant"), emsReport: model("emsReport"), emsSubmission: model("emsSubmission") };
}

const buildFile = async (_prisma, row) => ({ xml: `<?xml version="1.0"?><${row.dataset}DataSet xmlns="http://www.nemsis.org">${row.reportNumber}</${row.dataset}DataSet>` });
const answer = (code, extra = "") =>
  `<S:Envelope xmlns:S="http://schemas.xmlsoap.org/soap/envelope/"><S:Body><ns2:SubmitDataResponse xmlns:ns2="http://ws.nemsis.org/"><ns2:requestType>SubmitData</ns2:requestType><ns2:requestHandle>H-1</ns2:requestHandle><ns2:statusCode>${code}</ns2:statusCode>${extra}</ns2:SubmitDataResponse></S:Body></S:Envelope>`;

test("server switches: mode defaults off, login needs all three parts, per department slug", () => {
  assert.equal(readSubmitMode({}), "off");
  assert.equal(readSubmitMode({ IDPH_NEMSIS_MODE: "LIVE" }), "live");
  assert.equal(readSubmitMode({ IDPH_NEMSIS_MODE: "yes" }), "off");
  assert.equal(accountFor("ciems", LIVE).username, "IL-0000-a");
  assert.equal(accountFor("other", LIVE), null);
  assert.equal(accountFor("ciems", { IDPH_NEMSIS_ACCOUNTS: "not json" }), null);
  assert.equal(accountFor("ciems", { IDPH_NEMSIS_ACCOUNTS: JSON.stringify({ ciems: { username: "x", password: "y" } }) }), null);
  assert.deepEqual(cleanSubmission({ enabled: true }), { enabled: false, startDate: "" }, "no start date means off");
  assert.deepEqual(cleanSubmission(ON), ON);
});

test("SOAP requests follow the NEMSIS WSDL and escape the login", () => {
  const account = accountFor("ciems", LIVE);
  const check = queryLimitEnvelope(account);
  assert.match(check, /<ws:QueryLimitRequest><ws:username>IL-0000-a<\/ws:username><ws:password>p&lt;w&gt;&amp;d<\/ws:password>/);
  assert.match(check, /<ws:requestType>QueryLimit<\/ws:requestType>/);
  const submit = submitDataEnvelope(account, { dataset: "EMS", xml: '<?xml version="1.0"?><EMSDataSet/>', additionalInfo: "26-0001" });
  assert.match(submit, /<ws:payloadOfXmlElement><EMSDataSet\/><\/ws:payloadOfXmlElement>/);
  assert.match(submit, /<ws:requestDataSchema>61<\/ws:requestDataSchema><ws:schemaVersion>3\.5\.1<\/ws:schemaVersion>/);
  assert.match(submitDataEnvelope(account, { dataset: "DEM", xml: "<DEMDataSet/>" }), /<ws:requestDataSchema>62</);
});

test("state answers map to history statuses without chart values", () => {
  assert.equal(outcomeFor(parseWsResponse(answer(1))).status, "Accepted");
  assert.equal(outcomeFor(parseWsResponse(answer(-11))).status, "Accepted");
  assert.equal(outcomeFor(parseWsResponse(answer(3))).status, "Accepted with warnings");
  assert.deepEqual([outcomeFor(parseWsResponse(answer(10))).status, outcomeFor(parseWsResponse(answer(10))).retry], ["Sent", "soon"]);
  assert.deepEqual([outcomeFor(parseWsResponse(answer(-1))).status, outcomeFor(parseWsResponse(answer(-1))).retry], ["Failed", ""]);
  assert.deepEqual([outcomeFor(parseWsResponse(answer(-20))).status, outcomeFor(parseWsResponse(answer(-20))).retry], ["Failed", "backoff"]);
  assert.equal(outcomeFor(parseWsResponse("<faultstring>Could not reach the state service</faultstring>")).retry, "backoff");
  const rejected = outcomeFor(
    parseWsResponse(
      answer(
        -12,
        "<ns2:reports><ns2:xmlValidationErrorReport><ns2:totalErrorCount>1</ns2:totalErrorCount><ns2:xmlError><ns2:desc>bad</ns2:desc><ns2:failedElementList><ns2:xmlElementInfo><ns2:elementName>ePatient.02</ns2:elementName><ns2:elementLocationUnknown>Yes</ns2:elementLocationUnknown><ns2:value>Smithfake</ns2:value></ns2:xmlElementInfo></ns2:failedElementList></ns2:xmlError></ns2:xmlValidationErrorReport></ns2:reports>",
      ),
    ),
  );
  assert.equal(rejected.status, "Rejected");
  assert.match(rejected.summary, /1 XML error.*ePatient\.02/);
  assert.doesNotMatch(rejected.summary, /Smithfake/, "patient values are never stored");
});

test("locking queues a chart only when sending is on and it is on or after the start date", async () => {
  const prisma = fakePrisma();
  const report = { id: "r1", reportNumber: "26-0001", lockedAt: new Date("2026-12-05T10:00:00Z") };
  assert.equal(await queueLockedChart(prisma, { tenantId: "tA", report, submission: { enabled: false, startDate: "2026-12-01" } }), null);
  assert.equal(await queueLockedChart(prisma, { tenantId: "tA", report: { ...report, lockedAt: new Date("2026-11-30T10:00:00Z") }, submission: ON }), null);
  const queued = await queueLockedChart(prisma, { tenantId: "tA", report, submission: ON });
  assert.equal(queued.status, "Pending");
  assert.equal((await queueLockedChart(prisma, { tenantId: "tA", report, submission: ON })).id, queued.id, "no second pending row");
});

test("sending: off mode never calls the state; live sends, records the handle, and skips an identical accepted file", async () => {
  const prisma = fakePrisma();
  const calls = [];
  const transport = async (url, action, body) => {
    calls.push({ url, action, body });
    return answer(1);
  };
  const row = await prisma.emsSubmission.create({ data: { tenantId: "tA", dataset: "EMS", reportId: "r1", reportNumber: "26-0001", status: "Pending", nextAttemptAt: new Date() } });
  const off = await sendSubmission(prisma, row, { buildFile, env: { ...LIVE, IDPH_NEMSIS_MODE: "check" }, transport });
  assert.equal(off.status, "Failed");
  assert.equal(off.nextAttemptAt, null);
  assert.equal(calls.length, 0, "check mode sends no chart");

  const sent = await sendSubmission(prisma, { ...row, attempts: 0 }, { buildFile, env: LIVE, transport });
  assert.equal(sent.status, "Accepted");
  assert.equal(sent.requestHandle, "H-1");
  assert.equal(calls[0].action, "SubmitData");
  assert.equal(calls[0].url, LIVE.IDPH_NEMSIS_URL);

  const again = await prisma.emsSubmission.create({ data: { tenantId: "tA", dataset: "EMS", reportId: "r1", reportNumber: "26-0001", status: "Pending", nextAttemptAt: new Date() } });
  const skipped = await sendSubmission(prisma, again, { buildFile, env: LIVE, transport });
  assert.equal(skipped.status, "Accepted");
  assert.match(skipped.responseSummary, /already accepted/);
  assert.equal(calls.length, 1, "an unchanged file is not sent twice");

  const other = await prisma.emsSubmission.create({ data: { tenantId: "tB", dataset: "EMS", reportId: "r9", reportNumber: "26-0009", status: "Pending", nextAttemptAt: new Date() } });
  assert.equal((await sendSubmission(prisma, other, { buildFile, env: LIVE, transport })).status, "Failed", "a department without its own login sends nothing");
  assert.equal(calls.length, 1);
});

test("worker: catch-up queues missed charts, sends them, then checks a processing file until accepted", async () => {
  resetSweepForTests();
  const prisma = fakePrisma();
  prisma.tables.emsReport.push(
    { id: "r1", tenantId: "tA", status: "Locked", deletedAt: null, reportNumber: "26-0001", lockedAt: new Date("2026-12-10T10:00:00Z") },
    { id: "r0", tenantId: "tA", status: "Locked", deletedAt: null, reportNumber: "26-0000", lockedAt: new Date("2026-11-10T10:00:00Z") },
    { id: "r2", tenantId: "tA", status: "Draft", deletedAt: null, reportNumber: "26-0002", lockedAt: null },
  );
  const actions = [];
  const transport = async (_url, action) => {
    actions.push(action);
    return action === "SubmitData" ? answer(10) : answer(1).replace("SubmitDataResponse", "RetrieveStatusResponse");
  };
  const options = { buildFile, submissionSettingsFor: async () => [{ tenantId: "tA", submission: ON }], env: LIVE, transport };
  assert.deepEqual(await processSubmissionsOnce(prisma, { ...options, env: {} }), { sent: 0, checked: 0, queued: 0 }, "off by default");

  const first = await processSubmissionsOnce(prisma, { ...options, now: new Date() });
  assert.equal(first.queued, 1, "only the chart locked on or after the start date");
  assert.equal(prisma.tables.emsSubmission[0].reportId, "r1");
  assert.equal(prisma.tables.emsSubmission[0].status, "Sent");

  const later = new Date(Date.now() + 20 * 60_000);
  const second = await processSubmissionsOnce(prisma, { ...options, now: later });
  assert.equal(second.checked, 1);
  assert.equal(prisma.tables.emsSubmission[0].status, "Accepted");
  assert.deepEqual(actions, ["SubmitData", "RetrieveStatus"]);
});
