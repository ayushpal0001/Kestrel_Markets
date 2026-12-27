-- AlterTable
ALTER TABLE "ReferralCommission" ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "payoutJournalId" TEXT,
ADD COLUMN     "periodEnd" TIMESTAMP(3),
ADD COLUMN     "periodStart" TIMESTAMP(3),
ADD COLUMN     "refereeId" TEXT;

-- CreateTable
CREATE TABLE "VipTier" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minTurnover" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "rateBps" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VipTier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RakebackAccrual" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "turnoverMicros" BIGINT NOT NULL,
    "rateBps" INTEGER NOT NULL,
    "tierCode" TEXT NOT NULL,
    "amountMicros" BIGINT NOT NULL,
    "journalEntryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RakebackAccrual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoRedemption" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "promoId" TEXT NOT NULL,
    "amountMicros" BIGINT NOT NULL,
    "journalEntryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromoRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VipTier_code_key" ON "VipTier"("code");

-- CreateIndex
CREATE INDEX "VipTier_active_minTurnover_idx" ON "VipTier"("active", "minTurnover");

-- CreateIndex
CREATE UNIQUE INDEX "RakebackAccrual_journalEntryId_key" ON "RakebackAccrual"("journalEntryId");

-- CreateIndex
CREATE INDEX "RakebackAccrual_userId_periodStart_idx" ON "RakebackAccrual"("userId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "RakebackAccrual_userId_periodStart_key" ON "RakebackAccrual"("userId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "PromoRedemption_journalEntryId_key" ON "PromoRedemption"("journalEntryId");

-- CreateIndex
CREATE INDEX "PromoRedemption_userId_idx" ON "PromoRedemption"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PromoRedemption_userId_promoId_key" ON "PromoRedemption"("userId", "promoId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralCommission_payoutJournalId_key" ON "ReferralCommission"("payoutJournalId");

-- CreateIndex
CREATE INDEX "ReferralCommission_userId_idx" ON "ReferralCommission"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralCommission_referralId_periodStart_key" ON "ReferralCommission"("referralId", "periodStart");

-- AddForeignKey
ALTER TABLE "ReferralCommission" ADD CONSTRAINT "ReferralCommission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RakebackAccrual" ADD CONSTRAINT "RakebackAccrual_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoRedemption" ADD CONSTRAINT "PromoRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoRedemption" ADD CONSTRAINT "PromoRedemption_promoId_fkey" FOREIGN KEY ("promoId") REFERENCES "PromoCode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

