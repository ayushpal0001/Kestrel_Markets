-- DropForeignKey
ALTER TABLE "ReferralCommission" DROP CONSTRAINT "ReferralCommission_referralId_fkey";

-- DropIndex
DROP INDEX "ReferralCommission_referralId_idx";

-- DropIndex
DROP INDEX "ReferralCommission_referralId_periodStart_key";

-- AlterTable
ALTER TABLE "ReferralCommission" DROP COLUMN "referralId",
ADD COLUMN     "referralCodeId" TEXT NOT NULL,
ALTER COLUMN "periodStart" SET NOT NULL;

-- CreateIndex
CREATE INDEX "ReferralCommission_referralCodeId_idx" ON "ReferralCommission"("referralCodeId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralCommission_referralCodeId_refereeId_periodStart_key" ON "ReferralCommission"("referralCodeId", "refereeId", "periodStart");

-- AddForeignKey
ALTER TABLE "ReferralCommission" ADD CONSTRAINT "ReferralCommission_referralCodeId_fkey" FOREIGN KEY ("referralCodeId") REFERENCES "ReferralCode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

