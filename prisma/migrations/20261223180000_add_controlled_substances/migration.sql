-- CreateTable
CREATE TABLE "ControlledDrug" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "concentration" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT 'vial',
    "deaSchedule" TEXT NOT NULL DEFAULT 'II',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ControlledDrug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlledLot" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "drugId" TEXT NOT NULL,
    "lotNumber" TEXT NOT NULL,
    "expiresOn" DATE NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ControlledLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlledEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventNumber" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "kitId" TEXT NOT NULL,
    "toKitId" TEXT NOT NULL DEFAULT '',
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "tagNumber" TEXT NOT NULL DEFAULT '',
    "tagColor" TEXT NOT NULL DEFAULT '',
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "reversesEventId" TEXT,
    "detailsJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ControlledEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlledEventLine" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "kitId" TEXT NOT NULL,
    "drugId" TEXT NOT NULL,
    "lotId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "expected" INTEGER,
    "counted" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControlledEventLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlledSignature" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "signerName" TEXT NOT NULL DEFAULT '',
    "method" TEXT NOT NULL DEFAULT 'pin',
    "emsLevel" TEXT NOT NULL DEFAULT '',
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControlledSignature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlledSettings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "countFrequency" TEXT NOT NULL DEFAULT '24h',
    "tagNumberMode" TEXT NOT NULL DEFAULT 'required',
    "signerLevelsJson" JSONB NOT NULL DEFAULT '[]',
    "expirationWarningDays" INTEGER NOT NULL DEFAULT 30,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ControlledSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ControlledDrug_tenantId_idx" ON "ControlledDrug"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlledDrug_tenantId_name_concentration_key" ON "ControlledDrug"("tenantId", "name", "concentration");

-- CreateIndex
CREATE INDEX "ControlledLot_tenantId_idx" ON "ControlledLot"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlledLot_tenantId_drugId_lotNumber_key" ON "ControlledLot"("tenantId", "drugId", "lotNumber");

-- CreateIndex
CREATE INDEX "ControlledEvent_tenantId_kitId_idx" ON "ControlledEvent"("tenantId", "kitId");

-- CreateIndex
CREATE INDEX "ControlledEvent_tenantId_occurredAt_idx" ON "ControlledEvent"("tenantId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "ControlledEvent_tenantId_eventNumber_key" ON "ControlledEvent"("tenantId", "eventNumber");

-- CreateIndex
CREATE INDEX "ControlledEventLine_tenantId_kitId_idx" ON "ControlledEventLine"("tenantId", "kitId");

-- CreateIndex
CREATE INDEX "ControlledEventLine_eventId_idx" ON "ControlledEventLine"("eventId");

-- CreateIndex
CREATE INDEX "ControlledSignature_tenantId_idx" ON "ControlledSignature"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlledSignature_eventId_userId_key" ON "ControlledSignature"("eventId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlledSettings_tenantId_key" ON "ControlledSettings"("tenantId");

-- AddForeignKey
ALTER TABLE "ControlledDrug" ADD CONSTRAINT "ControlledDrug_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledLot" ADD CONSTRAINT "ControlledLot_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledLot" ADD CONSTRAINT "ControlledLot_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "ControlledDrug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledEvent" ADD CONSTRAINT "ControlledEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledEventLine" ADD CONSTRAINT "ControlledEventLine_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledEventLine" ADD CONSTRAINT "ControlledEventLine_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ControlledEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledSignature" ADD CONSTRAINT "ControlledSignature_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledSignature" ADD CONSTRAINT "ControlledSignature_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ControlledEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlledSettings" ADD CONSTRAINT "ControlledSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

