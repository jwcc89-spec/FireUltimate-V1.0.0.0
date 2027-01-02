/**
 * /api/qualifications: Schedule Settings edits the department list and what each person holds.
 * Every route needs settings.department (see permissions.mjs), the same right that saved the old lists.
 */
import {
  QualificationError,
  addQualification,
  prepareDepartment,
  qualificationView,
  reorderQualifications,
  retireQualification,
  savePeopleQualifications,
  updateQualification,
} from "./store.mjs";

export function registerQualificationRoutes(app, { prisma, publicErrorMessage, afterPeopleSaved }) {
  const handle = (work) => async (request, response) => {
    try {
      const tenantId = request.tenant?.id;
      if (!tenantId) {
        response.status(400).json({ ok: false, message: "Missing tenant context." });
        return;
      }
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const actor = String(request.auth?.username ?? "").slice(0, 200);
      const extra = await work({ tenantId, body, actor, id: request.params.id });
      response.json({ ok: true, data: { ...(await qualificationView(prisma, tenantId)), ...extra } });
    } catch (error) {
      const expected = error instanceof QualificationError;
      const duplicate = error?.code === "P2002";
      response.status(expected || duplicate ? 400 : 500).json({
        ok: false,
        message: expected
          ? error.message
          : duplicate
            ? "That name is already on the list."
            : publicErrorMessage(error, "The qualification change was not saved."),
      });
    }
  };

  app.get("/api/qualifications", handle(({ tenantId }) => prepareDepartment(prisma, tenantId)));
  app.post("/api/qualifications", handle(({ tenantId, body, actor }) => addQualification(prisma, tenantId, body, actor)));
  app.put("/api/qualifications/order", handle(({ tenantId, body, actor }) => reorderQualifications(prisma, tenantId, body, actor)));
  app.put(
    "/api/qualifications/people",
    handle(async ({ tenantId, body, actor }) => {
      const people = await savePeopleQualifications(prisma, tenantId, body, actor);
      afterPeopleSaved?.(tenantId);
      return { people };
    }),
  );
  app.patch("/api/qualifications/:id", handle(({ tenantId, id, body, actor }) => updateQualification(prisma, tenantId, id, body, actor)));
  app.delete("/api/qualifications/:id", handle(({ tenantId, id, actor }) => retireQualification(prisma, tenantId, id, actor)));
}
