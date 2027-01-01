-- CreateTable
CREATE TABLE "TimeOffRequest" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "typeName" TEXT NOT NULL,
    "startDateKey" TEXT NOT NULL,
    "endDateKey" TEXT NOT NULL,
    "fullShift" BOOLEAN NOT NULL DEFAULT true,
    "startTime" TEXT NOT NULL DEFAULT '',
    "endTime" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decidedByUserId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT NOT NULL DEFAULT '',
    "decidedAsSeat" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimeOffRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberAvailability" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "fullDay" BOOLEAN NOT NULL DEFAULT true,
    "startTime" TEXT NOT NULL DEFAULT '',
    "endTime" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtCallout" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'broadcast',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "seatsJson" JSONB NOT NULL DEFAULT '[]',
    "sheetJson" JSONB NOT NULL DEFAULT '{}',
    "startedByUserId" TEXT NOT NULL DEFAULT '',
    "publishedByUserId" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtCallout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtCalloutContact" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "calloutId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "half" TEXT NOT NULL,
    "wave" INTEGER NOT NULL DEFAULT 1,
    "eligibility" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'sent',
    "hours" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtCalloutContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobPosting" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "seatsJson" JSONB NOT NULL DEFAULT '[]',
    "qualificationsJson" JSONB NOT NULL DEFAULT '[]',
    "note" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobPosting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobSignup" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "postingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'signed',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobSignup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VacationBid" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "shiftLetter" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'setup',
    "currentUserId" TEXT,
    "turnStartedAt" TIMESTAMP(3),
    "turnEndsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VacationBid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VacationBidPick" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "bidId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'picked',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VacationBidPick_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtEqualizationCharge" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "hours" DECIMAL(8,2) NOT NULL,
    "kind" TEXT NOT NULL,
    "calloutId" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtEqualizationCharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtRuleSetPublication" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "ruleSetKey" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "publishedBy" TEXT NOT NULL DEFAULT '',
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtRuleSetPublication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyItem" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "parLevel" INTEGER NOT NULL DEFAULT 0,
    "minimum" INTEGER NOT NULL DEFAULT 0,
    "vendor" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyLot" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "lotNumber" TEXT NOT NULL DEFAULT '',
    "expiration" DATE,
    "locationKind" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyTransaction" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "lotId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "userId" TEXT NOT NULL,
    "sourceKind" TEXT NOT NULL DEFAULT '',
    "sourceId" TEXT NOT NULL DEFAULT '',
    "fromLocationKind" TEXT NOT NULL DEFAULT '',
    "fromLocationId" TEXT NOT NULL DEFAULT '',
    "toLocationKind" TEXT NOT NULL DEFAULT '',
    "toLocationId" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PpeType" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "routineInspectionMonths" INTEGER NOT NULL DEFAULT 6,
    "advancedInspectionMonths" INTEGER NOT NULL DEFAULT 12,
    "advancedCleaningMonths" INTEGER NOT NULL DEFAULT 12,
    "retirementYears" INTEGER NOT NULL DEFAULT 10,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PpeType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PpeItem" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ppeTypeId" TEXT NOT NULL,
    "manufacturer" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "serial" TEXT NOT NULL DEFAULT '',
    "size" TEXT NOT NULL DEFAULT '',
    "manufactureDate" DATE,
    "inServiceDate" DATE,
    "status" TEXT NOT NULL DEFAULT 'in_service',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PpeItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PpeEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "incidentNumber" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "userId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PpeEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "locationKind" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportTemplate" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filtersJson" JSONB NOT NULL DEFAULT '{}',
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsDashboard" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "layoutJson" JSONB NOT NULL DEFAULT '{}',
    "sharedWithJson" JSONB NOT NULL DEFAULT '{}',
    "menuPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsDashboard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportPullLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reportType" TEXT NOT NULL,
    "filtersJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportPullLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportSchedule" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "cadence" TEXT NOT NULL,
    "weekday" INTEGER,
    "intervalMonths" INTEGER,
    "timeHhmm" TEXT NOT NULL,
    "recipientsJson" JSONB NOT NULL DEFAULT '[]',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TimeOffRequest_tenantId_idx" ON "TimeOffRequest"("tenantId");

-- CreateIndex
CREATE INDEX "TimeOffRequest_tenantId_userId_startDateKey_idx" ON "TimeOffRequest"("tenantId", "userId", "startDateKey");

-- CreateIndex
CREATE INDEX "TimeOffRequest_tenantId_status_idx" ON "TimeOffRequest"("tenantId", "status");

-- CreateIndex
CREATE INDEX "MemberAvailability_tenantId_idx" ON "MemberAvailability"("tenantId");

-- CreateIndex
CREATE INDEX "MemberAvailability_tenantId_userId_dateKey_idx" ON "MemberAvailability"("tenantId", "userId", "dateKey");

-- CreateIndex
CREATE INDEX "MemberAvailability_tenantId_dateKey_idx" ON "MemberAvailability"("tenantId", "dateKey");

-- CreateIndex
CREATE INDEX "OtCallout_tenantId_idx" ON "OtCallout"("tenantId");

-- CreateIndex
CREATE INDEX "OtCallout_tenantId_dateKey_idx" ON "OtCallout"("tenantId", "dateKey");

-- CreateIndex
CREATE INDEX "OtCallout_tenantId_status_idx" ON "OtCallout"("tenantId", "status");

-- CreateIndex
CREATE INDEX "OtCalloutContact_tenantId_idx" ON "OtCalloutContact"("tenantId");

-- CreateIndex
CREATE INDEX "OtCalloutContact_tenantId_calloutId_idx" ON "OtCalloutContact"("tenantId", "calloutId");

-- CreateIndex
CREATE INDEX "OtCalloutContact_tenantId_userId_idx" ON "OtCalloutContact"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "JobPosting_tenantId_idx" ON "JobPosting"("tenantId");

-- CreateIndex
CREATE INDEX "JobPosting_tenantId_dateKey_idx" ON "JobPosting"("tenantId", "dateKey");

-- CreateIndex
CREATE INDEX "JobSignup_tenantId_idx" ON "JobSignup"("tenantId");

-- CreateIndex
CREATE INDEX "JobSignup_tenantId_userId_idx" ON "JobSignup"("tenantId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "JobSignup_tenantId_postingId_userId_key" ON "JobSignup"("tenantId", "postingId", "userId");

-- CreateIndex
CREATE INDEX "VacationBid_tenantId_idx" ON "VacationBid"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "VacationBid_tenantId_year_shiftLetter_key" ON "VacationBid"("tenantId", "year", "shiftLetter");

-- CreateIndex
CREATE INDEX "VacationBidPick_tenantId_idx" ON "VacationBidPick"("tenantId");

-- CreateIndex
CREATE INDEX "VacationBidPick_tenantId_bidId_status_idx" ON "VacationBidPick"("tenantId", "bidId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "VacationBidPick_tenantId_bidId_userId_dateKey_key" ON "VacationBidPick"("tenantId", "bidId", "userId", "dateKey");

-- CreateIndex
CREATE INDEX "OtEqualizationCharge_tenantId_idx" ON "OtEqualizationCharge"("tenantId");

-- CreateIndex
CREATE INDEX "OtEqualizationCharge_tenantId_userId_createdAt_idx" ON "OtEqualizationCharge"("tenantId", "userId", "createdAt");

-- CreateIndex
CREATE INDEX "OtEqualizationCharge_tenantId_calloutId_idx" ON "OtEqualizationCharge"("tenantId", "calloutId");

-- CreateIndex
CREATE INDEX "OtRuleSetPublication_tenantId_idx" ON "OtRuleSetPublication"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "OtRuleSetPublication_tenantId_ruleSetKey_version_key" ON "OtRuleSetPublication"("tenantId", "ruleSetKey", "version");

-- CreateIndex
CREATE INDEX "SupplyItem_tenantId_idx" ON "SupplyItem"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplyItem_tenantId_name_key" ON "SupplyItem"("tenantId", "name");

-- CreateIndex
CREATE INDEX "SupplyLot_tenantId_idx" ON "SupplyLot"("tenantId");

-- CreateIndex
CREATE INDEX "SupplyLot_tenantId_itemId_idx" ON "SupplyLot"("tenantId", "itemId");

-- CreateIndex
CREATE INDEX "SupplyLot_tenantId_locationKind_locationId_idx" ON "SupplyLot"("tenantId", "locationKind", "locationId");

-- CreateIndex
CREATE INDEX "SupplyLot_tenantId_expiration_idx" ON "SupplyLot"("tenantId", "expiration");

-- CreateIndex
CREATE INDEX "SupplyTransaction_tenantId_idx" ON "SupplyTransaction"("tenantId");

-- CreateIndex
CREATE INDEX "SupplyTransaction_tenantId_itemId_idx" ON "SupplyTransaction"("tenantId", "itemId");

-- CreateIndex
CREATE INDEX "SupplyTransaction_tenantId_lotId_idx" ON "SupplyTransaction"("tenantId", "lotId");

-- CreateIndex
CREATE INDEX "SupplyTransaction_tenantId_sourceKind_sourceId_idx" ON "SupplyTransaction"("tenantId", "sourceKind", "sourceId");

-- CreateIndex
CREATE INDEX "PpeType_tenantId_idx" ON "PpeType"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "PpeType_tenantId_name_key" ON "PpeType"("tenantId", "name");

-- CreateIndex
CREATE INDEX "PpeItem_tenantId_idx" ON "PpeItem"("tenantId");

-- CreateIndex
CREATE INDEX "PpeItem_tenantId_userId_idx" ON "PpeItem"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "PpeItem_tenantId_ppeTypeId_idx" ON "PpeItem"("tenantId", "ppeTypeId");

-- CreateIndex
CREATE INDEX "PpeEvent_tenantId_idx" ON "PpeEvent"("tenantId");

-- CreateIndex
CREATE INDEX "PpeEvent_tenantId_itemId_occurredAt_idx" ON "PpeEvent"("tenantId", "itemId", "occurredAt");

-- CreateIndex
CREATE INDEX "JournalEntry_tenantId_idx" ON "JournalEntry"("tenantId");

-- CreateIndex
CREATE INDEX "JournalEntry_tenantId_locationKind_locationId_occurredAt_idx" ON "JournalEntry"("tenantId", "locationKind", "locationId", "occurredAt");

-- CreateIndex
CREATE INDEX "ReportTemplate_tenantId_idx" ON "ReportTemplate"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportTemplate_tenantId_name_key" ON "ReportTemplate"("tenantId", "name");

-- CreateIndex
CREATE INDEX "AnalyticsDashboard_tenantId_idx" ON "AnalyticsDashboard"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsDashboard_tenantId_name_key" ON "AnalyticsDashboard"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsDashboard_tenantId_menuPath_key" ON "AnalyticsDashboard"("tenantId", "menuPath");

-- CreateIndex
CREATE INDEX "ReportPullLog_tenantId_idx" ON "ReportPullLog"("tenantId");

-- CreateIndex
CREATE INDEX "ReportPullLog_tenantId_userId_createdAt_idx" ON "ReportPullLog"("tenantId", "userId", "createdAt");

-- CreateIndex
CREATE INDEX "ReportSchedule_tenantId_idx" ON "ReportSchedule"("tenantId");

-- CreateIndex
CREATE INDEX "ReportSchedule_tenantId_templateId_idx" ON "ReportSchedule"("tenantId", "templateId");

-- AddForeignKey
ALTER TABLE "TimeOffRequest" ADD CONSTRAINT "TimeOffRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeOffRequest" ADD CONSTRAINT "TimeOffRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberAvailability" ADD CONSTRAINT "MemberAvailability_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberAvailability" ADD CONSTRAINT "MemberAvailability_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtCallout" ADD CONSTRAINT "OtCallout_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtCalloutContact" ADD CONSTRAINT "OtCalloutContact_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtCalloutContact" ADD CONSTRAINT "OtCalloutContact_calloutId_fkey" FOREIGN KEY ("calloutId") REFERENCES "OtCallout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtCalloutContact" ADD CONSTRAINT "OtCalloutContact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobPosting" ADD CONSTRAINT "JobPosting_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSignup" ADD CONSTRAINT "JobSignup_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSignup" ADD CONSTRAINT "JobSignup_postingId_fkey" FOREIGN KEY ("postingId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSignup" ADD CONSTRAINT "JobSignup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VacationBid" ADD CONSTRAINT "VacationBid_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VacationBidPick" ADD CONSTRAINT "VacationBidPick_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VacationBidPick" ADD CONSTRAINT "VacationBidPick_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "VacationBid"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VacationBidPick" ADD CONSTRAINT "VacationBidPick_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtEqualizationCharge" ADD CONSTRAINT "OtEqualizationCharge_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtEqualizationCharge" ADD CONSTRAINT "OtEqualizationCharge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtRuleSetPublication" ADD CONSTRAINT "OtRuleSetPublication_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyItem" ADD CONSTRAINT "SupplyItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyLot" ADD CONSTRAINT "SupplyLot_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyLot" ADD CONSTRAINT "SupplyLot_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "SupplyItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyTransaction" ADD CONSTRAINT "SupplyTransaction_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyTransaction" ADD CONSTRAINT "SupplyTransaction_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "SupplyItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyTransaction" ADD CONSTRAINT "SupplyTransaction_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "SupplyLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PpeType" ADD CONSTRAINT "PpeType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PpeItem" ADD CONSTRAINT "PpeItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PpeItem" ADD CONSTRAINT "PpeItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PpeItem" ADD CONSTRAINT "PpeItem_ppeTypeId_fkey" FOREIGN KEY ("ppeTypeId") REFERENCES "PpeType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PpeEvent" ADD CONSTRAINT "PpeEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PpeEvent" ADD CONSTRAINT "PpeEvent_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PpeItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTemplate" ADD CONSTRAINT "ReportTemplate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsDashboard" ADD CONSTRAINT "AnalyticsDashboard_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportPullLog" ADD CONSTRAINT "ReportPullLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportPullLog" ADD CONSTRAINT "ReportPullLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportSchedule" ADD CONSTRAINT "ReportSchedule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportSchedule" ADD CONSTRAINT "ReportSchedule_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ReportTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
