/**
 * Stage 9 alert hooks for inspections, checklists, policies, incidents and trades.
 * Every function is called after the save committed, is tenant-scoped, and never throws
 * (a notification problem must not break a save). Times shown to people are 24-hour.
 */
import { notifyEvent } from "./dispatch.mjs";
import { userIdsForNames } from "./maintenanceAlerts.mjs";

function tenantAndActor(request) {
  return { tenantId: request?.tenant?.id, actorUserId: String(request?.auth?.userId ?? "") };
}

async function safely(label, work) {
  try {
    await work();
  } catch (error) {
    console.error(`[notifications] ${label} alert failed:`, error?.message ?? error);
  }
}

/** An apparatus inspection was submitted (not a draft) with failed items. */
export async function notifyInspectionSubmitted(prisma, request, { before = null, after }) {
  await safely("inspection", async () => {
    const { tenantId, actorUserId } = tenantAndActor(request);
    if (!tenantId || !after || after.status !== "Submitted" || !(after.repairCount > 0)) return;
    if (before?.status === "Submitted") return;
    const failed = after.repairCount;
    const rigCheck = after.subjectKind === "rigcheck";
    await notifyEvent(prisma, {
      tenantId,
      actorUserId,
      eventKey: "inspection.deficiency",
      title: `${rigCheck ? "Rig check" : "Inspection"} with deficiencies: ${after.subjectRef || after.submissionNumber}`,
      body: `${failed} failed item${failed === 1 ? "" : "s"} on ${after.submissionNumber}. Completed by ${after.completedByName || "unknown"}.`,
      linkPath: rigCheck ? "/e-checks/daily-rig-checks" : "/e-checks/apparatus-inspections",
    });
  });
}

/** A checklist submission was flagged. */
export async function notifyChecklistSubmitted(prisma, request, { after }) {
  await safely("checklist", async () => {
    const { tenantId, actorUserId } = tenantAndActor(request);
    if (!tenantId || !after || after.status !== "Flagged") return;
    const details = after.detailsJson && typeof after.detailsJson === "object" ? after.detailsJson : {};
    const name = String(details.templateName ?? "Checklist");
    const target = String(details.targetLabel ?? after.subjectRef ?? "");
    await notifyEvent(prisma, {
      tenantId,
      actorUserId,
      eventKey: "checklist.flagged",
      title: `Flagged checklist: ${name}${target ? ` - ${target}` : ""}`,
      body: `${after.repairCount} item${after.repairCount === 1 ? "" : "s"} flagged by ${after.completedByName || "unknown"}.`,
      linkPath: "/e-checks/checklists",
    });
  });
}

/** Policies or DTBs were assigned. `userIds` may contain "" which means everyone in this department. */
export async function notifyPoliciesAssigned(prisma, request, { policies, userIds }) {
  await safely("policy", async () => {
    const { tenantId, actorUserId } = tenantAndActor(request);
    if (!tenantId || !policies?.length || !userIds?.length) return;
    let recipients = userIds.filter(Boolean);
    if (userIds.includes("")) {
      const everyone = await prisma.user.findMany({ where: { tenantId }, select: { id: true } });
      recipients = everyone.map((user) => user.id);
    }
    recipients = [...new Set(recipients)];
    if (recipients.length === 0) return;
    const first = policies[0];
    const more = policies.length > 1 ? ` and ${policies.length - 1} more` : "";
    await notifyEvent(prisma, {
      tenantId,
      actorUserId,
      eventKey: "policy.assigned",
      title: `${first.kind === "dtb" ? "DTB" : "Policy"} assigned to you: ${first.title}${more}`,
      body: "Open it and acknowledge when you have read it.",
      linkPath: first.kind === "dtb" ? "/policies/dtbs" : "/policies/manual",
      directUserIds: recipients,
    });
  });
}

/** A new incident or CAD dispatch was created (urgent). */
export async function notifyIncidentCreated(prisma, { tenantId, actorUserId = "", incident }) {
  await safely("incident", async () => {
    if (!tenantId || !incident) return;
    const label = incident.incidentNumber || incident.dispatchNumber || "New incident";
    const where = [incident.address, incident.incidentType].filter(Boolean).join(" - ");
    await notifyEvent(prisma, {
      tenantId,
      actorUserId,
      eventKey: "incident.created",
      title: `New incident: ${label}`,
      body: where.slice(0, 300),
      linkPath: "/incidents-mapping/incidents",
    });
  });
}

const TRADE_LINK = "/personnel/trades";

/**
 * Runs after a trade request or answer was saved. `trade` is the API shape (usernames, names, status).
 * `action` is the PATCH action ("" for a new request).
 */
export async function notifyTradeSaved(prisma, request, { action = "", trade }) {
  await safely("trade", async () => {
    const { tenantId, actorUserId } = tenantAndActor(request);
    if (!tenantId || !trade) return;
    const when = `${trade.tradeDate}${trade.startTime ? ` ${trade.startTime}-${trade.endTime}` : ""}`.trim();
    if (!action) {
      const to = await userIdsForNames(prisma, tenantId, [trade.counterpartUsername]);
      await notifyEvent(prisma, {
        tenantId,
        actorUserId,
        eventKey: "trade.requested",
        title: `Trade request from ${trade.requesterName}`,
        body: when,
        linkPath: TRADE_LINK,
        directUserIds: to,
      });
      return;
    }
    if (trade.status === "awaiting_admin" && action === "accept") {
      await notifyEvent(prisma, {
        tenantId,
        actorUserId,
        eventKey: "trade.needsApproval",
        title: `Trade needs approval: ${trade.requesterName} and ${trade.counterpartName}`,
        body: when,
        linkPath: TRADE_LINK,
      });
    }
    const decided =
      (action === "accept" && trade.status === "accepted") ||
      (action === "deny" && trade.status === "denied") ||
      (action === "approve" && trade.status === "accepted") ||
      (action === "admin_deny" && trade.status === "admin_denied");
    if (decided) {
      const requester = await userIdsForNames(prisma, tenantId, [trade.requesterUsername]);
      const verb = trade.status === "denied" || trade.status === "admin_denied" ? "denied" : "approved";
      await notifyEvent(prisma, {
        tenantId,
        actorUserId,
        eventKey: "trade.decided",
        title: `Your trade was ${verb}`,
        body: when,
        linkPath: TRADE_LINK,
        directUserIds: requester,
      });
    }
  });
}

/**
 * Express middleware placed before the trade routes. It watches the JSON the route sends and, only when the route
 * answered ok with a trade, sends the alert. The route code itself is not changed.
 */
export function tradeAlertMiddleware(prisma) {
  return (request, response, next) => {
    const originalJson = response.json.bind(response);
    response.json = (payload) => {
      const result = originalJson(payload);
      if (payload?.ok === true && payload.trade && response.statusCode < 400) {
        const action = request.method === "PATCH" ? String(request.body?.action ?? "") : "";
        void notifyTradeSaved(prisma, request, { action, trade: payload.trade });
      }
      return result;
    };
    next();
  };
}
