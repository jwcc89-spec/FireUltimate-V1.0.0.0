-- AlterTable
ALTER TABLE "MaintenanceRecord" ADD COLUMN "assignedUserId" TEXT;

-- Fill assignedUserId only when the stored name matches exactly one person in the same department.
UPDATE "MaintenanceRecord" AS mr
SET "assignedUserId" = matched.user_id
FROM (
  SELECT
    mr2.id AS record_id,
    MIN(u.id) AS user_id
  FROM "MaintenanceRecord" AS mr2
  INNER JOIN "User" AS u
    ON u."tenantId" = mr2."tenantId"
  LEFT JOIN "DepartmentDetails" AS dd
    ON dd."tenantId" = mr2."tenantId"
  WHERE mr2."assignedUserId" IS NULL
    AND NULLIF(BTRIM(COALESCE(mr2."detailsJson"->>'assignedTo', '')), '') IS NOT NULL
    AND (
      LOWER(BTRIM(u.username)) = LOWER(BTRIM(mr2."detailsJson"->>'assignedTo'))
      OR LOWER(BTRIM(COALESCE(
        dd."payloadJson"->'userFullNames'->>u.username,
        dd."payloadJson"->'userFullNames'->>LOWER(u.username),
        ''
      ))) = LOWER(BTRIM(mr2."detailsJson"->>'assignedTo'))
    )
  GROUP BY mr2.id
  HAVING COUNT(DISTINCT u.id) = 1
) AS matched
WHERE mr.id = matched.record_id;

-- CreateIndex
CREATE INDEX "MaintenanceRecord_tenantId_assignedUserId_idx" ON "MaintenanceRecord"("tenantId", "assignedUserId");

-- AddForeignKey
ALTER TABLE "MaintenanceRecord" ADD CONSTRAINT "MaintenanceRecord_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
