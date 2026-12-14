-- CreateTable
CREATE TABLE "CustomFieldDefinition" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'text',
    "optionsJson" JSONB NOT NULL DEFAULT '[]',
    "linkedElement" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CustomFieldDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomFieldPlacement" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL DEFAULT '',
    "label" TEXT NOT NULL DEFAULT '',
    "required" BOOLEAN NOT NULL DEFAULT false,
    "requiredWhenJson" JSONB NOT NULL DEFAULT '{}',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "CustomFieldPlacement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomFieldValue" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "value" JSONB NOT NULL DEFAULT '""',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "CustomFieldValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmReviewType" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "statusesJson" JSONB NOT NULL DEFAULT '[]',
    "autoCreateOnLock" BOOLEAN NOT NULL DEFAULT false,
    "reviewerGroupIds" JSONB NOT NULL DEFAULT '[]',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EmsQmReviewType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmReview" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "reportNumber" TEXT NOT NULL DEFAULT '',
    "reviewTypeId" TEXT NOT NULL,
    "reviewNumber" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT '',
    "reviewerUserId" TEXT,
    "reviewerName" TEXT NOT NULL DEFAULT '',
    "rating" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "EmsQmReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmFeedback" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "sentToCrewAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmsQmFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmNote" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsQmNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsQmMessage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "authorUserId" TEXT,
    "authorName" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmsQmMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomFieldDefinition_tenantId_idx" ON "CustomFieldDefinition"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomFieldDefinition_tenantId_fieldKey_key" ON "CustomFieldDefinition"("tenantId", "fieldKey");

-- CreateIndex
CREATE INDEX "CustomFieldPlacement_tenantId_module_sectionId_idx" ON "CustomFieldPlacement"("tenantId", "module", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomFieldPlacement_tenantId_definitionId_module_sectionId_key" ON "CustomFieldPlacement"("tenantId", "definitionId", "module", "sectionId");

-- CreateIndex
CREATE INDEX "CustomFieldValue_tenantId_incidentId_idx" ON "CustomFieldValue"("tenantId", "incidentId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomFieldValue_tenantId_definitionId_incidentId_key" ON "CustomFieldValue"("tenantId", "definitionId", "incidentId");

-- CreateIndex
CREATE INDEX "EmsQmReviewType_tenantId_idx" ON "EmsQmReviewType"("tenantId");

-- CreateIndex
CREATE INDEX "EmsQmReview_tenantId_status_idx" ON "EmsQmReview"("tenantId", "status");

-- CreateIndex
CREATE INDEX "EmsQmReview_tenantId_reviewerUserId_idx" ON "EmsQmReview"("tenantId", "reviewerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "EmsQmReview_tenantId_reportId_reviewTypeId_key" ON "EmsQmReview"("tenantId", "reportId", "reviewTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "EmsQmReview_tenantId_reviewNumber_key" ON "EmsQmReview"("tenantId", "reviewNumber");

-- CreateIndex
CREATE INDEX "EmsQmFeedback_tenantId_reviewId_idx" ON "EmsQmFeedback"("tenantId", "reviewId");

-- CreateIndex
CREATE INDEX "EmsQmNote_tenantId_reviewId_idx" ON "EmsQmNote"("tenantId", "reviewId");

-- CreateIndex
CREATE INDEX "EmsQmMessage_tenantId_reportId_createdAt_idx" ON "EmsQmMessage"("tenantId", "reportId", "createdAt");

-- AddForeignKey
ALTER TABLE "CustomFieldDefinition" ADD CONSTRAINT "CustomFieldDefinition_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldPlacement" ADD CONSTRAINT "CustomFieldPlacement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldPlacement" ADD CONSTRAINT "CustomFieldPlacement_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "CustomFieldDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldValue" ADD CONSTRAINT "CustomFieldValue_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomFieldValue" ADD CONSTRAINT "CustomFieldValue_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "CustomFieldDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmReviewType" ADD CONSTRAINT "EmsQmReviewType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmReview" ADD CONSTRAINT "EmsQmReview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmReview" ADD CONSTRAINT "EmsQmReview_reviewTypeId_fkey" FOREIGN KEY ("reviewTypeId") REFERENCES "EmsQmReviewType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmFeedback" ADD CONSTRAINT "EmsQmFeedback_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmFeedback" ADD CONSTRAINT "EmsQmFeedback_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "EmsQmReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmNote" ADD CONSTRAINT "EmsQmNote_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmNote" ADD CONSTRAINT "EmsQmNote_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "EmsQmReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsQmMessage" ADD CONSTRAINT "EmsQmMessage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

