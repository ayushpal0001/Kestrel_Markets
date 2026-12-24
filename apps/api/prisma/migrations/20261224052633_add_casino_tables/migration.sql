-- CreateEnum
CREATE TYPE "TableKind" AS ENUM ('SLOTS', 'LIVE');

-- CreateTable
CREATE TABLE "CasinoTable" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "TableKind" NOT NULL,
    "minBetCents" INTEGER NOT NULL DEFAULT 100,
    "maxBetCents" INTEGER NOT NULL DEFAULT 10000000,
    "rtp" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CasinoTable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CasinoTableRound" (
    "id" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "betCents" INTEGER NOT NULL,
    "payoutCents" INTEGER NOT NULL,
    "multiplier" DOUBLE PRECISION NOT NULL,
    "won" BOOLEAN NOT NULL,
    "result" JSONB NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CasinoTableRound_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CasinoTable_slug_key" ON "CasinoTable"("slug");

-- CreateIndex
CREATE INDEX "CasinoTableRound_tableId_createdAt_idx" ON "CasinoTableRound"("tableId", "createdAt");

-- CreateIndex
CREATE INDEX "CasinoTableRound_userId_createdAt_idx" ON "CasinoTableRound"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CasinoTableRound_userId_idempotencyKey_key" ON "CasinoTableRound"("userId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "CasinoTableRound" ADD CONSTRAINT "CasinoTableRound_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "CasinoTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasinoTableRound" ADD CONSTRAINT "CasinoTableRound_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "ProgressEvent_userId_key_unique" RENAME TO "ProgressEvent_userId_key_key";
