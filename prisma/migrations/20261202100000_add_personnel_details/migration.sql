-- CreateTable
CREATE TABLE "PersonnelDetails" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL DEFAULT '',
    "lastName" TEXT NOT NULL DEFAULT '',
    "personnelId" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "phoneVerifiedAt" TIMESTAMP(3),
    "emsLevel" TEXT NOT NULL DEFAULT '',
    "emsLicenseNumber" TEXT NOT NULL DEFAULT '',
    "emsLicenseExpiresOn" DATE,
    "detailsJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "PersonnelDetails_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PersonnelDetails_userId_key" ON "PersonnelDetails"("userId");

-- CreateIndex
CREATE INDEX "PersonnelDetails_tenantId_idx" ON "PersonnelDetails"("tenantId");

-- AddForeignKey
ALTER TABLE "PersonnelDetails" ADD CONSTRAINT "PersonnelDetails_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonnelDetails" ADD CONSTRAINT "PersonnelDetails_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
