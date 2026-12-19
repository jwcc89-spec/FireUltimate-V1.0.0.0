/** Works out which maintenance alerts a save should send. Called after the save committed; never throws. */
import { notifyEvent } from "./dispatch.mjs";

const OPEN = ["Draft", "Scheduled", "Open", "Assigned", "In Progress", "Parts Ordered"];

function detailsOf(row) {
  const raw = row?.detailsJson;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

function assetLabel(row) {
  const assets = Array.isArray(detailsOf(row).assets) ? detailsOf(row).assets : [];
  const labels = assets.map((asset) => String(asset?.label ?? asset?.ref ?? "").trim()).filter(Boolean);
  return labels.length > 0 ? labels.join(", ") : row.assetRef || "";
}

/** Finds sign-in accounts by username or full name (case-insensitive). Tenant-scoped. */
export async function userIdsForNames(prisma, tenantId, names) {
  const wanted = new Set(names.map((name) => String(name ?? "").trim().toLowerCase()).filter(Boolean));
  if (wanted.size === 0) return [];
  const [users, department] = await Promise.all([
    prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true } }),
    prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } }),
  ]);
  const fullNames = department?.payloadJson?.userFullNames;
  const ids = [];
  for (const user of users) {
    const full = fullNames && typeof fullNames === "object" ? String(fullNames[user.username] ?? "") : "";
    if (wanted.has(user.username.toLowerCase()) || (full && wanted.has(full.trim().toLowerCase()))) ids.push(user.id);
  }
  return ids;
}

export async function notifyMaintenanceSaved(prisma, request, { before = null, after }) {
  try {
    const tenantId = request.tenant?.id;
    const actorUserId = String(request.auth?.userId ?? "");
    if (!tenantId || !after) return;
    const label = assetLabel(after);
    const base = {
      tenantId,
      actorUserId,
      linkPath: after.assetKind === "equipment" ? "/apparatus/equipment-maintenance" : "/apparatus/maintenance-logs",
    };
    const summary = `${after.recordNumber}${label ? ` - ${label}` : ""}\n${String(after.description ?? "").slice(0, 300)}`.trim();

    if (!before) {
      await notifyEvent(prisma, { ...base, eventKey: "maintenance.created", title: `New maintenance: ${after.recordNumber}`, body: summary });
    }
    const outNow = Boolean(after.outOfService) && OPEN.includes(after.status);
    const outBefore = Boolean(before?.outOfService) && OPEN.includes(before?.status);
    if (outNow && !outBefore) {
      await notifyEvent(prisma, {
        ...base,
        eventKey: "maintenance.outOfService",
        title: `Out of Service: ${label || after.recordNumber}`,
        body: summary,
      });
    }
    if (after.status === "Completed" && before?.status !== "Completed") {
      const creator = await userIdsForNames(prisma, tenantId, [after.createdBy]);
      await notifyEvent(prisma, {
        ...base,
        eventKey: "maintenance.completed",
        title: `Maintenance completed: ${after.recordNumber}`,
        body: summary,
        directUserIds: creator,
      });
    }
    const assignedIdNow = String(after.assignedUserId ?? "").trim();
    const assignedIdBefore = String(before?.assignedUserId ?? "").trim();
    if (assignedIdNow && assignedIdNow !== assignedIdBefore) {
      const assignee = await prisma.user.findFirst({
        where: { id: assignedIdNow, tenantId },
        select: { id: true },
      });
      if (assignee) {
        await notifyEvent(prisma, {
          ...base,
          eventKey: "maintenance.assigned",
          title: `Maintenance assigned to you: ${after.recordNumber}`,
          body: summary,
          directUserIds: [assignee.id],
        });
      }
    } else if (!assignedIdNow) {
      const assignedNow = String(detailsOf(after).assignedTo ?? "").trim();
      const assignedBefore = String(detailsOf(before).assignedTo ?? "").trim();
      if (assignedNow && assignedNow.toLowerCase() !== assignedBefore.toLowerCase()) {
        const assignee = await userIdsForNames(prisma, tenantId, [assignedNow]);
        if (assignee.length === 1) {
          await notifyEvent(prisma, {
            ...base,
            eventKey: "maintenance.assigned",
            title: `Maintenance assigned to you: ${after.recordNumber}`,
            body: summary,
            directUserIds: assignee,
          });
        }
      }
    }
  } catch (error) {
    console.error("[notifications] maintenance alert failed:", error?.message ?? error);
  }
}
