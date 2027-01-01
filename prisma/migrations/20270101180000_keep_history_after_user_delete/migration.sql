-- DropForeignKey
ALTER TABLE "OtEqualizationCharge" DROP CONSTRAINT "OtEqualizationCharge_userId_fkey";

-- DropForeignKey
ALTER TABLE "PpeItem" DROP CONSTRAINT "PpeItem_userId_fkey";

-- DropForeignKey
ALTER TABLE "ReportPullLog" DROP CONSTRAINT "ReportPullLog_userId_fkey";

-- AlterTable
ALTER TABLE "OtEqualizationCharge" ADD COLUMN     "userName" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "PpeItem" ADD COLUMN     "userName" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "ReportPullLog" ADD COLUMN     "userName" TEXT NOT NULL DEFAULT '';

