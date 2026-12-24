/**
 * IDPH state submission (NEMSIS plan 8.2 and 8.3): NEMSIS V3 web service client, send queue and status screen.
 *
 * Server switches (environment only, never payloadJson, the browser or the repo):
 *   IDPH_NEMSIS_MODE      off (default) | check (QueryLimit login check only) | live (SubmitData allowed)
 *   IDPH_NEMSIS_URL       SOAP endpoint, for example https://data.biospatial.io/NemsisWsService/
 *   IDPH_NEMSIS_ACCOUNTS  JSON keyed by department slug: {"ciems":{"username":"…","password":"…","organization":"…"}}
 * Department switch (EMS settings, ems.manage): submission.enabled plus submission.startDate. Only charts locked on or
 * after the start date are sent, so test charts from before go-live never reach the state (Illinois has no test service).
 *
 * The submission history stores status codes, counts and element names only, never values from a chart.
 * Message format: docs/ems/nemsis-3.5.1/wsdl/NEMSIS_V3_core.wsdl.
 */
import { createHash } from "node:crypto";
import { hasPermission } from "../auth/access.mjs";
import { PublicError } from "../http/publicError.mjs";
import { escapeXml } from "./emsNemsisXml.mjs";
import { actorOf, sendError, tenantIdOf } from "./moduleHelpers.mjs";

export const SCHEMA_VERSION = "3.5.1";
const DATA_SCHEMA = { EMS: "61", DEM: "62" };
const WS_NS = "http://ws.nemsis.org/";
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS = 10;
const BATCH = 10;
const SWEEP_EVERY_MS = 60 * 60 * 1000;
const STATUS_CHECK_MINUTES = 5;
const HISTORY_ROWS = 100;
const OPEN_STATUSES = ["Pending", "Sent"];

/** Pending: waiting to send. Sent: the state is still processing (code 0 or 10). */
export const SUBMISSION_STATUSES = ["Pending", "Sent", "Accepted", "Accepted with warnings", "Rejected", "Failed"];

export function readSubmitMode(env = process.env) {
  const mode = String(env.IDPH_NEMSIS_MODE ?? "").trim().toLowerCase();
  return mode === "check" || mode === "live" ? mode : "off";
}

/** The department's login, or null. The password never leaves the server. */
export function accountFor(slug, env = process.env) {
  let accounts;
  try {
    accounts = JSON.parse(String(env.IDPH_NEMSIS_ACCOUNTS ?? "") || "{}");
  } catch {
    return null;
  }
  const entry = accounts?.[String(slug ?? "").trim().toLowerCase()];
  if (!entry || typeof entry !== "object") return null;
  const account = { username: String(entry.username ?? "").trim(), password: String(entry.password ?? ""), organization: String(entry.organization ?? "").trim() };
  return account.username && account.password && account.organization ? account : null;
}

export function endpointOf(env = process.env) {
  const url = String(env.IDPH_NEMSIS_URL ?? "").trim();
  return /^https:\/\/[^\s]+$/.test(url) ? url : "";
}

/** The department's switch in EMS settings. Charts locked before startDate are never sent. */
export function cleanSubmission(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(source.startDate ?? "")) ? String(source.startDate) : "";
  return { enabled: source.enabled === true && Boolean(startDate), startDate };
}

const credentialXml = (account) =>
  `<ws:username>${escapeXml(account.username)}</ws:username><ws:password>${escapeXml(account.password)}</ws:password><ws:organization>${escapeXml(account.organization)}</ws:organization>`;

const envelope = (body) =>
  `<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ws="${WS_NS}"><soapenv:Header/><soapenv:Body>${body}</soapenv:Body></soapenv:Envelope>`;

export function queryLimitEnvelope(account) {
  return envelope(`<ws:QueryLimitRequest>${credentialXml(account)}<ws:requestType>QueryLimit</ws:requestType></ws:QueryLimitRequest>`);
}

export function submitDataEnvelope(account, { dataset, xml, additionalInfo = "" }) {
  const payload = String(xml).replace(/^\s*<\?xml[^>]*\?>\s*/, "");
  return envelope(
    `<ws:SubmitDataRequest>${credentialXml(account)}<ws:requestType>SubmitData</ws:requestType>` +
      `<ws:submitPayload><ws:payloadOfXmlElement>${payload}</ws:payloadOfXmlElement></ws:submitPayload>` +
      `<ws:requestDataSchema>${DATA_SCHEMA[dataset]}</ws:requestDataSchema><ws:schemaVersion>${SCHEMA_VERSION}</ws:schemaVersion>` +
      `<ws:additionalInfo>${escapeXml(additionalInfo)}</ws:additionalInfo></ws:SubmitDataRequest>`,
  );
}

export function retrieveStatusEnvelope(account, requestHandle) {
  return envelope(
    `<ws:RetrieveStatusRequest>${credentialXml(account)}<ws:requestType>RetrieveStatus</ws:requestType>` +
      `<ws:requestHandle>${escapeXml(requestHandle)}</ws:requestHandle><ws:originalRequestType>SubmitData</ws:originalRequestType>` +
      `<ws:additionalInfo></ws:additionalInfo></ws:RetrieveStatusRequest>`,
  );
}

/** First text of an element by local name (any namespace prefix). */
function tagText(xml, name) {
  const match = new RegExp(`<(?:[\\w.-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}>`).exec(xml);
  return match ? match[1].trim() : "";
}

function allTagText(xml, name, max) {
  const pattern = new RegExp(`<(?:[\\w.-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}>`, "g");
  const found = [];
  for (const match of xml.matchAll(pattern)) {
    found.push(match[1].trim());
    if (found.length >= max) break;
  }
  return found;
}

/** Reads a SOAP answer: status code, request handle, limit and a summary with no chart values. */
export function parseWsResponse(xml) {
  const body = String(xml ?? "");
  const fault = tagText(body, "faultstring");
  const code = tagText(body, "statusCode");
  const errors = Number(tagText(body, "totalErrorCount")) || 0;
  const elements = [...new Set(allTagText(body, "elementName", 20))].slice(0, 5);
  const schematronFailures = (body.match(/<(?:[\w.-]+:)?failed-assert\b/g) ?? []).length;
  return {
    statusCode: code === "" || Number.isNaN(Number(code)) ? null : Number(code),
    requestHandle: tagText(body, "requestHandle").slice(0, 200),
    limitKb: Number(tagText(body, "limit")) || null,
    fault: fault.slice(0, 200),
    serverError: tagText(body, "serverErrorMessage").replace(/<[^>]+>/g, "").slice(0, 200),
    xmlErrors: errors,
    schematronFailures,
    elements,
  };
}

const CODE_TEXT = {
  1: "Accepted.",
  2: "Accepted with Schematron errors reported.",
  3: "Accepted with Schematron warnings.",
  4: "Accepted with state data warnings.",
  5: "Accepted with data quality warnings.",
  6: "Partly accepted; Schematron errors reported.",
  0: "The state is still processing the file.",
  10: "The file passed checks; the state is still processing it.",
  [-1]: "The state refused the username or password.",
  [-2]: "This login may not use that operation.",
  [-3]: "This login may not send for that organization.",
  [-4]: "The state said a request value was not valid.",
  [-5]: "The state said the request values do not go together.",
  [-11]: "The state already had this exact file.",
  [-12]: "Rejected: the file failed the state's XML check.",
  [-13]: "Rejected: a FATAL Schematron rule failed.",
  [-14]: "Rejected: an ERROR Schematron rule failed.",
  [-15]: "Rejected: a critical state data rule failed.",
  [-16]: "Rejected: a critical data quality rule failed.",
  [-20]: "The state's server had an error.",
  [-21]: "The state's server had a database error.",
  [-22]: "The state's server had a file or network error.",
  [-30]: "Rejected: the file is larger than the state allows.",
  [-40]: "The state has no status for this file.",
  [-41]: "The state's status for this file expired.",
  [-42]: "The state said the tracking number is not valid.",
  [-43]: "The state does not know this tracking number.",
  [-50]: "The state's server is busy.",
};

/**
 * What to do with an answer: the history status, whether to try again later, and a short summary.
 * retry: "soon" (status check), "backoff" (send again later), or "" (stop).
 */
export function outcomeFor(parsed) {
  const code = parsed.statusCode;
  const details = [];
  if (parsed.xmlErrors) details.push(`${parsed.xmlErrors} XML error${parsed.xmlErrors === 1 ? "" : "s"}`);
  if (parsed.schematronFailures) details.push(`${parsed.schematronFailures} rule${parsed.schematronFailures === 1 ? "" : "s"} failed`);
  if (parsed.elements.length) details.push(`elements: ${parsed.elements.join(", ")}`);
  if (parsed.serverError) details.push(parsed.serverError);
  if (code === null) {
    return { status: "Failed", retry: "backoff", summary: parsed.fault ? `SOAP fault: ${parsed.fault}` : "The state's answer could not be read." };
  }
  const base = CODE_TEXT[code] ?? (code > 100 ? `State success code ${code}.` : code < -100 ? `State error code ${code}.` : `Code ${code}.`);
  const summary = [base, ...details].join(" ").slice(0, 500);
  if (code === 1 || code === -11 || code > 100) return { status: "Accepted", retry: "", summary };
  if (code >= 2 && code <= 6) return { status: "Accepted with warnings", retry: "", summary };
  if (code === 0 || code === 10) return { status: "Sent", retry: "soon", summary };
  if ([-12, -13, -14, -15, -16, -30].includes(code)) return { status: "Rejected", retry: "", summary };
  if ([-1, -2, -3, -4, -5, -42, -43].includes(code) || code < -100) return { status: "Failed", retry: "", summary };
  return { status: "Failed", retry: "backoff", summary };
}

/** 5 minutes, doubling, at most a day. */
export function nextAttemptAfter(attempts, now = new Date()) {
  const minutes = Math.min(5 * 2 ** Math.max(0, attempts - 1), 24 * 60);
  return new Date(now.getTime() + minutes * 60_000);
}

export const fileHashOf = (xml) => createHash("sha256").update(String(xml)).digest("hex");

/** POSTs one SOAP request. Network failures come back as a fault so the queue can retry. */
export async function soapTransport(url, action, body) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${WS_NS}${action}"` },
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const textBody = await response.text();
    if (!response.ok && !/statusCode|faultstring/.test(textBody)) {
      return `<faultstring>HTTP ${response.status} from the state service</faultstring>`;
    }
    return textBody;
  } catch (error) {
    return `<faultstring>${escapeXml(error?.name === "TimeoutError" ? "The state service did not answer in time" : "Could not reach the state service")}</faultstring>`;
  }
}

async function tenantSlug(prisma, tenantId) {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  return tenant?.slug ?? "";
}

/** Called after a chart is locked. Queues it only when the department switched sending on and the chart qualifies. */
export async function queueLockedChart(prisma, { tenantId, report, submission, actor = "", now = new Date() }) {
  const settings = cleanSubmission(submission);
  if (!settings.enabled || !report?.lockedAt) return null;
  if (new Date(report.lockedAt).toISOString().slice(0, 10) < settings.startDate) return null;
  const open = await prisma.emsSubmission.findFirst({ where: { tenantId, reportId: report.id, dataset: "EMS", status: "Pending" } });
  if (open) return open;
  return prisma.emsSubmission.create({
    data: { tenantId, dataset: "EMS", reportId: report.id, reportNumber: String(report.reportNumber ?? ""), status: "Pending", nextAttemptAt: now, createdBy: actor },
  });
}

/**
 * Sends one queued row. buildFile(prisma, row) returns { xml } or { skip: "reason" }.
 * The file is built when it is sent, so it always matches the chart as locked now.
 */
export async function sendSubmission(prisma, row, { buildFile, env = process.env, transport = soapTransport, now = new Date() }) {
  const fail = (summary, retry) =>
    prisma.emsSubmission.update({
      where: { id: row.id },
      data: { status: "Failed", attempts: row.attempts + 1, lastAttemptAt: now, nextAttemptAt: retry ? nextAttemptAfter(row.attempts + 1, now) : null, responseCode: "", responseSummary: summary },
    });
  const account = accountFor(await tenantSlug(prisma, row.tenantId), env);
  const url = endpointOf(env);
  if (readSubmitMode(env) !== "live" || !account || !url) return fail("Sending is switched off on the server or this department has no state login.", false);
  const built = await buildFile(prisma, row);
  if (built.skip) return fail(built.skip, false);
  const fileHash = fileHashOf(built.xml);
  const already = await prisma.emsSubmission.findFirst({
    where: { tenantId: row.tenantId, dataset: row.dataset, reportId: row.reportId, fileHash, status: { in: ["Accepted", "Accepted with warnings"] }, NOT: { id: row.id } },
  });
  if (already) {
    return prisma.emsSubmission.update({
      where: { id: row.id },
      data: { status: "Accepted", fileHash, lastAttemptAt: now, nextAttemptAt: null, responseSummary: "Not sent again: the state already accepted this exact file." },
    });
  }
  const answer = await transport(url, "SubmitData", submitDataEnvelope(account, { dataset: row.dataset, xml: built.xml, additionalInfo: row.reportNumber }));
  const parsed = parseWsResponse(answer);
  const outcome = outcomeFor(parsed);
  const attempts = row.attempts + 1;
  let nextAttemptAt = null;
  if (outcome.retry === "soon") nextAttemptAt = new Date(now.getTime() + STATUS_CHECK_MINUTES * 60_000);
  if (outcome.retry === "backoff" && attempts < MAX_ATTEMPTS) nextAttemptAt = nextAttemptAfter(attempts, now);
  return prisma.emsSubmission.update({
    where: { id: row.id },
    data: {
      status: outcome.status,
      attempts,
      lastAttemptAt: now,
      nextAttemptAt,
      fileHash,
      requestHandle: parsed.requestHandle,
      responseCode: parsed.statusCode === null ? "" : String(parsed.statusCode),
      responseSummary: outcome.retry === "backoff" && !nextAttemptAt ? `${outcome.summary} Gave up after ${attempts} tries; use Retry.` : outcome.summary,
    },
  });
}

/** Asks the state how a file it is still processing turned out. */
export async function checkSubmission(prisma, row, { env = process.env, transport = soapTransport, now = new Date() }) {
  const account = accountFor(await tenantSlug(prisma, row.tenantId), env);
  const url = endpointOf(env);
  if (readSubmitMode(env) !== "live" || !account || !url || !row.requestHandle) return null;
  const parsed = parseWsResponse(await transport(url, "RetrieveStatus", retrieveStatusEnvelope(account, row.requestHandle)));
  const outcome = outcomeFor(parsed);
  const stillOpen = outcome.status === "Sent" || outcome.retry === "backoff";
  return prisma.emsSubmission.update({
    where: { id: row.id },
    data: {
      status: outcome.retry === "backoff" ? "Sent" : outcome.status,
      lastAttemptAt: now,
      nextAttemptAt: stillOpen ? new Date(now.getTime() + STATUS_CHECK_MINUTES * 60_000 * 2) : null,
      responseCode: parsed.statusCode === null ? row.responseCode : String(parsed.statusCode),
      responseSummary: outcome.summary,
    },
  });
}

/**
 * Catch-up (8.3): charts locked on or after the start date that were never queued, or changed since their last
 * accepted file, are queued. Runs at most hourly, so every chart goes out well inside Illinois' monthly rule.
 */
export async function sweepDepartment(prisma, { tenantId, submission, now = new Date() }) {
  const settings = cleanSubmission(submission);
  if (!settings.enabled) return 0;
  const reports = await prisma.emsReport.findMany({
    where: { tenantId, deletedAt: null, status: "Locked", lockedAt: { gte: new Date(`${settings.startDate}T00:00:00Z`) } },
    select: { id: true, reportNumber: true, lockedAt: true },
  });
  if (reports.length === 0) return 0;
  const rows = await prisma.emsSubmission.findMany({ where: { tenantId, dataset: "EMS", reportId: { in: reports.map((report) => report.id) } }, orderBy: { createdAt: "desc" } });
  const latest = new Map();
  for (const row of rows) if (!latest.has(row.reportId)) latest.set(row.reportId, row);
  let queued = 0;
  for (const report of reports) {
    const last = latest.get(report.id);
    // Sent, waiting, or given up (Rejected / Failed without retry) after this lock: leave it for the status screen.
    if (last && new Date(last.createdAt) >= new Date(report.lockedAt)) continue;
    await queueLockedChart(prisma, { tenantId, report, submission: settings, actor: "catch-up", now });
    queued += 1;
  }
  return queued;
}

let lastSweepAt = 0;

/** One pass of the worker: send due rows, check processing rows, and hourly catch-up. */
export async function processSubmissionsOnce(prisma, { buildFile, submissionSettingsFor, env = process.env, transport = soapTransport, now = new Date() }) {
  if (readSubmitMode(env) !== "live" || !endpointOf(env)) return { sent: 0, checked: 0, queued: 0 };
  let queued = 0;
  if (now.getTime() - lastSweepAt >= SWEEP_EVERY_MS) {
    lastSweepAt = now.getTime();
    for (const { tenantId, submission } of await submissionSettingsFor(prisma)) queued += await sweepDepartment(prisma, { tenantId, submission, now });
  }
  const due = await prisma.emsSubmission.findMany({
    where: { status: { in: ["Pending", "Failed"] }, nextAttemptAt: { lte: now } },
    orderBy: { nextAttemptAt: "asc" },
    take: BATCH,
  });
  for (const row of due) await sendSubmission(prisma, row, { buildFile, env, transport, now });
  const processing = await prisma.emsSubmission.findMany({ where: { status: "Sent", nextAttemptAt: { lte: now } }, orderBy: { nextAttemptAt: "asc" }, take: BATCH });
  for (const row of processing) await checkSubmission(prisma, row, { env, transport, now });
  return { sent: due.length, checked: processing.length, queued };
}

export function resetSweepForTests() {
  lastSweepAt = 0;
}

export function startSubmissionWorker(prisma, options, { intervalMs = 60_000 } = {}) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await processSubmissionsOnce(prisma, options);
    } catch (error) {
      console.error("[ems submit] run failed:", error?.message ?? error);
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

function serializeRow(row) {
  return {
    id: row.id,
    dataset: row.dataset,
    reportId: row.reportId ?? "",
    reportNumber: row.reportNumber,
    status: row.status,
    attempts: row.attempts,
    lastAttemptAt: row.lastAttemptAt ? new Date(row.lastAttemptAt).toISOString() : "",
    nextAttemptAt: row.nextAttemptAt ? new Date(row.nextAttemptAt).toISOString() : "",
    requestHandle: row.requestHandle,
    responseCode: row.responseCode,
    responseSummary: row.responseSummary,
    createdBy: row.createdBy,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

/** Status screen, login check, demographics send and retry. All need ems.manage. */
export function registerSubmissionRoutes(app, prisma, { buildFile, submissionSettingFor, env = process.env, transport = soapTransport }) {
  const guard = async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return null;
    if (!(await hasPermission(prisma, request, "ems.manage"))) {
      response.status(403).json({ ok: false, message: "State submission needs the ePCR manage permission." });
      return null;
    }
    return tenantId;
  };
  const configFor = async (tenantId) => {
    const account = accountFor(await tenantSlug(prisma, tenantId), env);
    const url = endpointOf(env);
    return {
      mode: readSubmitMode(env),
      endpointHost: url ? new URL(url).host : "",
      hasLogin: Boolean(account),
      username: account?.username ?? "",
      organization: account?.organization ?? "",
      ...cleanSubmission(await submissionSettingFor(prisma, tenantId)),
    };
  };

  app.get("/api/ems/submissions", async (request, response) => {
    const tenantId = await guard(request, response);
    if (!tenantId) return;
    try {
      const rows = await prisma.emsSubmission.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: HISTORY_ROWS });
      response.json({ ok: true, data: { config: await configFor(tenantId), rows: rows.map(serializeRow) } });
    } catch (error) {
      sendError(response, error, "Could not load the state submissions.");
    }
  });

  /** QueryLimit: proves the login works. Sends no chart. Allowed in check or live mode. */
  app.post("/api/ems/submissions/check", async (request, response) => {
    const tenantId = await guard(request, response);
    if (!tenantId) return;
    try {
      const account = accountFor(await tenantSlug(prisma, tenantId), env);
      const url = endpointOf(env);
      if (readSubmitMode(env) === "off" || !account || !url) throw new PublicError("The state login check is switched off on the server, or this department has no state login.");
      const parsed = parseWsResponse(await transport(url, "QueryLimit", queryLimitEnvelope(account)));
      const ok = parsed.statusCode === 51;
      response.json({
        ok: true,
        data: {
          loginWorks: ok,
          statusCode: parsed.statusCode,
          limitKb: ok ? parsed.limitKb : null,
          message: ok ? `Login works. The state accepts files up to ${parsed.limitKb ?? "?"} KB.` : outcomeFor(parsed).summary,
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not check the state login.");
    }
  });

  /** Queues the department's demographics file (DEM). Sent by the worker like charts. */
  app.post("/api/ems/submissions/dem", async (request, response) => {
    const tenantId = await guard(request, response);
    if (!tenantId) return;
    try {
      const config = await configFor(tenantId);
      if (config.mode !== "live" || !config.hasLogin || !config.enabled) throw new PublicError("Turn on Send to IDPH (and live mode on the server) before sending the demographics file.");
      const row = await prisma.emsSubmission.create({
        data: { tenantId, dataset: "DEM", reportNumber: "DEM", status: "Pending", nextAttemptAt: new Date(), createdBy: actorOf(request) },
      });
      const sent = await sendSubmission(prisma, row, { buildFile, env, transport });
      response.status(201).json({ ok: true, data: serializeRow(sent) });
    } catch (error) {
      sendError(response, error, "Could not send the demographics file.");
    }
  });

  app.post("/api/ems/submissions/:id/retry", async (request, response) => {
    const tenantId = await guard(request, response);
    if (!tenantId) return;
    try {
      const row = await prisma.emsSubmission.findFirst({ where: { id: String(request.params.id), tenantId } });
      if (!row) {
        response.status(404).json({ ok: false, message: "Submission not found." });
        return;
      }
      if (OPEN_STATUSES.includes(row.status) && row.status !== "Pending") throw new PublicError("The state is still processing this file.");
      if (row.status === "Accepted") throw new PublicError("The state already accepted this file. Lock the chart again after a change to send a new one.");
      const updated = await prisma.emsSubmission.update({ where: { id: row.id }, data: { status: "Pending", attempts: 0, nextAttemptAt: new Date() } });
      response.json({ ok: true, data: serializeRow(updated) });
    } catch (error) {
      sendError(response, error, "Could not queue the file again.");
    }
  });
}
