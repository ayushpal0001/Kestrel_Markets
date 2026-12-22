-- CreateEnum
CREATE TYPE "CasinoRoundStatus" AS ENUM ('RUNNING', 'SETTLED');

-- AlterTable
ALTER TABLE "CasinoRound" ADD COLUMN     "autoCashout" DOUBLE PRECISION,
ADD COLUMN     "crashPoint" DOUBLE PRECISION,
ADD COLUMN     "settledAt" TIMESTAMP(3),
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "status" "CasinoRoundStatus" NOT NULL DEFAULT 'SETTLED';
