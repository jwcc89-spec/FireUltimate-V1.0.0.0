-- CreateTable
CREATE TABLE "EmsReport" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportNumber" TEXT NOT NULL,
    "incidentId" TEXT,
    "incidentNumber" TEXT NOT NULL DEFAULT '',
    "dispatchNumber" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "serviceDate" DATE,
    "patientFirstName" TEXT NOT NULL DEFAULT '',
    "patientLastName" TEXT NOT NULL DEFAULT '',
    "chiefComplaint" TEXT NOT NULL DEFAULT '',
    "dispositionLabel" TEXT NOT NULL DEFAULT '',
    "primaryProviderName" TEXT NOT NULL DEFAULT '',
    "payload" JSONB NOT NULL DEFAULT '{}',
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EmsReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsReportChange" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorUsername" TEXT NOT NULL,
    "fieldNames" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmsReportChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsListItem" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "listKey" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT '',
    "label" TEXT NOT NULL,
    "levels" TEXT NOT NULL DEFAULT '',
    "detailsJson" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EmsListItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsAgencySettings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "detailsJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "EmsAgencySettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmsReport_tenantId_idx" ON "EmsReport"("tenantId");

-- CreateIndex
CREATE INDEX "EmsReport_tenantId_status_idx" ON "EmsReport"("tenantId", "status");

-- CreateIndex
CREATE INDEX "EmsReport_tenantId_incidentId_idx" ON "EmsReport"("tenantId", "incidentId");

-- CreateIndex
CREATE UNIQUE INDEX "EmsReport_tenantId_reportNumber_key" ON "EmsReport"("tenantId", "reportNumber");

-- CreateIndex
CREATE INDEX "EmsReportChange_tenantId_reportId_createdAt_idx" ON "EmsReportChange"("tenantId", "reportId", "createdAt");

-- CreateIndex
CREATE INDEX "EmsListItem_tenantId_idx" ON "EmsListItem"("tenantId");

-- CreateIndex
CREATE INDEX "EmsListItem_tenantId_listKey_idx" ON "EmsListItem"("tenantId", "listKey");

-- CreateIndex
CREATE UNIQUE INDEX "EmsAgencySettings_tenantId_key" ON "EmsAgencySettings"("tenantId");

-- AddForeignKey
ALTER TABLE "EmsReport" ADD CONSTRAINT "EmsReport_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsReportChange" ADD CONSTRAINT "EmsReportChange_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsListItem" ADD CONSTRAINT "EmsListItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsAgencySettings" ADD CONSTRAINT "EmsAgencySettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

