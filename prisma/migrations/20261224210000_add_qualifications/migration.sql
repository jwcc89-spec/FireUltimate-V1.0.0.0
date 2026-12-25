-- AlterTable
ALTER TABLE "QualificationOverrideRequest" ADD COLUMN     "personUserId" TEXT;

-- CreateTable
CREATE TABLE "Qualification" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Qualification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonQualification" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "qualificationId" TEXT NOT NULL,
    "issuedOn" DATE,
    "expiresOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "PersonQualification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Qualification_tenantId_idx" ON "Qualification"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Qualification_tenantId_name_key" ON "Qualification"("tenantId", "name");

-- CreateIndex
CREATE INDEX "PersonQualification_tenantId_idx" ON "PersonQualification"("tenantId");

-- CreateIndex
CREATE INDEX "PersonQualification_qualificationId_idx" ON "PersonQualification"("qualificationId");

-- CreateIndex
CREATE UNIQUE INDEX "PersonQualification_userId_qualificationId_key" ON "PersonQualification"("userId", "qualificationId");

-- AddForeignKey
ALTER TABLE "Qualification" ADD CONSTRAINT "Qualification_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonQualification" ADD CONSTRAINT "PersonQualification_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonQualification" ADD CONSTRAINT "PersonQualification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonQualification" ADD CONSTRAINT "PersonQualification_qualificationId_fkey" FOREIGN KEY ("qualificationId") REFERENCES "Qualification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
