-- CreateEnum
CREATE TYPE "CasinoGame" AS ENUM ('DICE', 'LIMBO', 'MINES', 'PLINKO', 'CRASH');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LedgerType" ADD VALUE 'CASINO_STAKE';
ALTER TYPE "LedgerType" ADD VALUE 'CASINO_WIN';

-- CreateTable
CREATE TABLE "CasinoSeed" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "serverSeed" TEXT NOT NULL,
    "serverSeedHash" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL DEFAULT '',
    "nonce" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CasinoSeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CasinoRound" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "game" "CasinoGame" NOT NULL,
    "betCents" INTEGER NOT NULL,
    "payoutCents" INTEGER NOT NULL,
    "multiplier" DOUBLE PRECISION NOT NULL,
    "won" BOOLEAN NOT NULL,
    "result" JSONB NOT NULL,
    "clientSeed" TEXT NOT NULL,
    "nonce" INTEGER NOT NULL,
    "serverSeed" TEXT NOT NULL,
    "serverSeedHash" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CasinoRound_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CasinoSeed_userId_key" ON "CasinoSeed"("userId");

-- CreateIndex
CREATE INDEX "CasinoRound_userId_createdAt_idx" ON "CasinoRound"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CasinoRound_userId_idempotencyKey_key" ON "CasinoRound"("userId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "CasinoSeed" ADD CONSTRAINT "CasinoSeed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasinoRound" ADD CONSTRAINT "CasinoRound_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
