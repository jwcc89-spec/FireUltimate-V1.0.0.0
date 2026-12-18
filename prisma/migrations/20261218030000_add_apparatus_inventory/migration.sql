-- CreateTable
CREATE TABLE "ApparatusInventory" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "unitRef" TEXT NOT NULL,
    "compartmentsJson" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ApparatusInventory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApparatusInventory_tenantId_idx" ON "ApparatusInventory"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "ApparatusInventory_tenantId_unitRef_key" ON "ApparatusInventory"("tenantId", "unitRef");

-- AddForeignKey
ALTER TABLE "ApparatusInventory" ADD CONSTRAINT "ApparatusInventory_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

