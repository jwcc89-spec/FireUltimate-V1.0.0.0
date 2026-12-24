-- CreateTable
CREATE TABLE "JobRun" (
    "id" TEXT NOT NULL,
    "jobKey" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT '',
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'running',
    "resultText" TEXT NOT NULL DEFAULT '',
    "errorText" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "JobRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobRun_scheduledFor_idx" ON "JobRun"("scheduledFor");

-- CreateIndex
CREATE UNIQUE INDEX "JobRun_jobKey_tenantId_scheduledFor_key" ON "JobRun"("jobKey", "tenantId", "scheduledFor");
