-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'FINISHED', 'ABANDONED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MarketKind" AS ENUM ('MONEYLINE', 'HANDICAP', 'TOTAL');

-- CreateEnum
CREATE TYPE "BetStatus" AS ENUM ('OPEN', 'SETTLED', 'CASHED_OUT', 'VOID');

-- CreateEnum
CREATE TYPE "BetResult" AS ENUM ('PENDING', 'WON', 'LOST', 'PUSH', 'VOID');

-- CreateTable
CREATE TABLE "Sport" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "League" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sportId" TEXT NOT NULL,

    CONSTRAINT "League_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SportsEvent" (
    "id" TEXT NOT NULL,
    "leagueId" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 120,
    "status" "EventStatus" NOT NULL DEFAULT 'SCHEDULED',
    "homeTeam" TEXT NOT NULL,
    "awayTeam" TEXT NOT NULL,
    "homeScore" INTEGER NOT NULL DEFAULT 0,
    "awayScore" INTEGER NOT NULL DEFAULT 0,
    "finishedAt" TIMESTAMP(3),
    "resultNote" TEXT,
    "scorePlan" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SportsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SportsMarket" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "kind" "MarketKind" NOT NULL,
    "title" TEXT NOT NULL,
    "status" "MarketStatus" NOT NULL DEFAULT 'OPEN',
    "line" DECIMAL(6,2),

    CONSTRAINT "SportsMarket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SportsSelection" (
    "id" TEXT NOT NULL,
    "marketId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "detail" TEXT,
    "odds" DECIMAL(5,2) NOT NULL,
    "previousOdds" DECIMAL(5,2),
    "result" "BetResult",

    CONSTRAINT "SportsSelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SportsBet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stake" DECIMAL(18,2) NOT NULL,
    "totalOdds" DECIMAL(6,2) NOT NULL,
    "potentialPayout" DECIMAL(18,2) NOT NULL,
    "status" "BetStatus" NOT NULL DEFAULT 'OPEN',
    "result" "BetResult" NOT NULL DEFAULT 'PENDING',
    "payout" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "effectiveOdds" DECIMAL(6,2),
    "cashOutAmount" DECIMAL(18,2),
    "cashOutAt" TIMESTAMP(3),
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "SportsBet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SportsBetSelection" (
    "id" TEXT NOT NULL,
    "betId" TEXT NOT NULL,
    "selectionId" TEXT NOT NULL,
    "odds" DECIMAL(5,2) NOT NULL,
    "result" "BetResult",

    CONSTRAINT "SportsBetSelection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sport_code_key" ON "Sport"("code");

-- CreateIndex
CREATE UNIQUE INDEX "League_code_key" ON "League"("code");

-- CreateIndex
CREATE INDEX "League_sportId_idx" ON "League"("sportId");

-- CreateIndex
CREATE INDEX "SportsEvent_status_startTime_idx" ON "SportsEvent"("status", "startTime");

-- CreateIndex
CREATE INDEX "SportsEvent_leagueId_startTime_idx" ON "SportsEvent"("leagueId", "startTime");

-- CreateIndex
CREATE INDEX "SportsMarket_eventId_idx" ON "SportsMarket"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "SportsMarket_eventId_kind_line_key" ON "SportsMarket"("eventId", "kind", "line");

-- CreateIndex
CREATE INDEX "SportsSelection_marketId_idx" ON "SportsSelection"("marketId");

-- CreateIndex
CREATE UNIQUE INDEX "SportsSelection_marketId_name_key" ON "SportsSelection"("marketId", "name");

-- CreateIndex
CREATE INDEX "SportsBet_userId_status_placedAt_idx" ON "SportsBet"("userId", "status", "placedAt");

-- CreateIndex
CREATE INDEX "SportsBet_userId_placedAt_idx" ON "SportsBet"("userId", "placedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SportsBet_userId_idempotencyKey_key" ON "SportsBet"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "SportsBetSelection_betId_idx" ON "SportsBetSelection"("betId");

-- CreateIndex
CREATE UNIQUE INDEX "SportsBetSelection_betId_selectionId_key" ON "SportsBetSelection"("betId", "selectionId");

-- AddForeignKey
ALTER TABLE "League" ADD CONSTRAINT "League_sportId_fkey" FOREIGN KEY ("sportId") REFERENCES "Sport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SportsEvent" ADD CONSTRAINT "SportsEvent_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SportsMarket" ADD CONSTRAINT "SportsMarket_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SportsEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SportsSelection" ADD CONSTRAINT "SportsSelection_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "SportsMarket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SportsBet" ADD CONSTRAINT "SportsBet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SportsBetSelection" ADD CONSTRAINT "SportsBetSelection_betId_fkey" FOREIGN KEY ("betId") REFERENCES "SportsBet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SportsBetSelection" ADD CONSTRAINT "SportsBetSelection_selectionId_fkey" FOREIGN KEY ("selectionId") REFERENCES "SportsSelection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
