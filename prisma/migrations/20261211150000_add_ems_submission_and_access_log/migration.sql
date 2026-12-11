-- CreateTable
CREATE TABLE "EmsSubmission" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dataset" TEXT NOT NULL DEFAULT 'EMS',
    "reportId" TEXT,
    "reportNumber" TEXT NOT NULL DEFAULT '',
    "fileHash" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "nextAttemptAt" TIMESTAMP(3),
    "requestHandle" TEXT NOT NULL DEFAULT '',
    "responseCode" TEXT NOT NULL DEFAULT '',
    "responseSummary" TEXT NOT NULL DEFAULT '',
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsAccessLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportId" TEXT,
    "reportNumber" TEXT NOT NULL DEFAULT '',
    "action" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorUsername" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmsAccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmsSubmission_tenantId_createdAt_idx" ON "EmsSubmission"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "EmsSubmission_tenantId_reportId_idx" ON "EmsSubmission"("tenantId", "reportId");

-- CreateIndex
CREATE INDEX "EmsSubmission_tenantId_status_idx" ON "EmsSubmission"("tenantId", "status");

-- CreateIndex
CREATE INDEX "EmsAccessLog_tenantId_reportId_createdAt_idx" ON "EmsAccessLog"("tenantId", "reportId", "createdAt");

-- CreateIndex
CREATE INDEX "EmsAccessLog_tenantId_createdAt_idx" ON "EmsAccessLog"("tenantId", "createdAt");

-- AddForeignKey
ALTER TABLE "EmsSubmission" ADD CONSTRAINT "EmsSubmission_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsAccessLog" ADD CONSTRAINT "EmsAccessLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

