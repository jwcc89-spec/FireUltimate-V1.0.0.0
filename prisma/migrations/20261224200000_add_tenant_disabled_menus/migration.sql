-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "disabledMenusJson" JSONB NOT NULL DEFAULT '[]';
