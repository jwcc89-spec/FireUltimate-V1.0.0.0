-- AlterTable
ALTER TABLE "PersonnelDetails" ADD COLUMN "smsDisabledAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TenantMessagingSettings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "smsFromNumber" TEXT NOT NULL DEFAULT '',
    "monthlyTextLimit" INTEGER NOT NULL DEFAULT 500,
    "limitWarnedMonth" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantMessagingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhoneVerification" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhoneVerification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TenantMessagingSettings_tenantId_key" ON "TenantMessagingSettings"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "PhoneVerification_userId_key" ON "PhoneVerification"("userId");

-- CreateIndex
CREATE INDEX "PhoneVerification_tenantId_idx" ON "PhoneVerification"("tenantId");

-- AddForeignKey
ALTER TABLE "TenantMessagingSettings" ADD CONSTRAINT "TenantMessagingSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneVerification" ADD CONSTRAINT "PhoneVerification_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
