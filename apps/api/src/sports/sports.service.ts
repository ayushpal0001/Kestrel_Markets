import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Prisma, $Enums } from "@prisma/client";
import { LedgerService } from "../ledger/ledger.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProgressService } from "../progress/progress.service";
import {
  cashOutQuote,
  productOdds,
  resolveEventSelections,
  round2,
  settleBet,
  type SelectionOutcome,
} from "./sports.engine";

const MIN_STAKE = 1;
const MAX_STAKE = 5_000;
const SWEEPER_MS = 10_000;

const dollars = (cents: number): Prisma.Decimal => new Prisma.Decimal(cents).div(100);
const centsOf = (value: unknown): number => Math.round(Number(value ?? 0) * 100);
const number = (value: Prisma.Decimal | number | string | undefined): number => Number(value ?? 0);

const betInclude = {
  selections: {
    include: {
      selection: {
        include: {
          market: {
            include: {
              selections: true,
              event: {
                include: {
                  league: { include: { sport: true } },
                },
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.SportsBetInclude;

interface ScoreEvent {
  minute: number;
  team: "home" | "away";
  value?: number;
}

interface ScorePlan {
  scores: ScoreEvent[];
}

interface SportSummary {
  id: string;
  code: string;
  name: string;
  leagueCount: number;
}

interface EventCard {
  id: string;
  status: string;
  startTime: string;
  durationMinutes: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  finishedAt: string | null;
  resultNote: string | null;
  league: { id: string; code: string; name: string; sport: { id: string; code: string; name: string } };
  markets: {
    id: string;
    kind: string;
    title: string;
    line: number | null;
    status: string;
    selections: {
      id: string;
      name: string;
      detail: string | null;
      odds: number;
      previousOdds: number | null;
      result: string | null;
    }[];
  }[];
}

interface BetSelectionView {
  id: string;
  selectionId: string;
  name: string;
  detail: string | null;
  odds: number;
  result: string | null;
  marketId: string;
  marketKind: string;
  marketTitle: string;
  marketLine: number | null;
  eventId: string;
  eventName: string;
  homeTeam: string;
  awayTeam: string;
  startTime: string;
  eventStatus: string;
  homeScore: number;
  awayScore: number;
  league: { id: string; code: string; name: string; sport: { id: string; code: string; name: string } };
}

interface BetView {
  id: string;
  stake: number;
  totalOdds: number;
  potentialPayout: number;
  status: string;
  result: string;
  payout: number;
  effectiveOdds: number | null;
  cashOutAmount: number | null;
  cashOutAt: string | null;
  placedAt: string;
  settledAt: string | null;
  selections: BetSelectionView[];
}

interface EngineMarket {
  id: string;
  kind: $Enums.MarketKind;
  line: number | null;
  selections: { id: string; name: string }[];
}

function serializeEvent(event: {
  id: string;
  status: $Enums.EventStatus;
  startTime: Date;
  durationMinutes: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  finishedAt: Date | null;
  resultNote: string | null;
  league: { id: string; code: string; name: string; sport: { id: string; code: string; name: string } };
  markets: {
    id: string;
    kind: $Enums.MarketKind;
    title: string;
    line: Prisma.Decimal | null;
    status: $Enums.MarketStatus;
    selections: {
      id: string;
      name: string;
      detail: string | null;
      odds: Prisma.Decimal;
      previousOdds: Prisma.Decimal | null;
      result: $Enums.BetResult | null;
    }[];
  }[];
}): EventCard {
  return {
    id: event.id,
    status: event.status,
    startTime: event.startTime.toISOString(),
    durationMinutes: event.durationMinutes,
    homeTeam: event.homeTeam,
    awayTeam: event.awayTeam,
    homeScore: event.homeScore,
    awayScore: event.awayScore,
    finishedAt: event.finishedAt?.toISOString() ?? null,
    resultNote: event.resultNote,
    league: event.league,
    markets: event.markets.map((market) => ({
      id: market.id,
      kind: market.kind,
      title: market.title,
      line: market.line === null ? null : number(market.line),
      status: market.status,
      selections: market.selections.map((selection) => ({
        id: selection.id,
        name: selection.name,
        detail: selection.detail,
        odds: number(selection.odds),
        previousOdds: selection.previousOdds === null ? null : number(selection.previousOdds),
        result: selection.result === null ? null : selection.result,
      })),
    })),
  };
}

function serializeBet(bet: {
  id: string;
  stake: Prisma.Decimal;
  totalOdds: Prisma.Decimal;
  potentialPayout: Prisma.Decimal;
  status: $Enums.BetStatus;
  result: $Enums.BetResult;
  payout: Prisma.Decimal;
  effectiveOdds: Prisma.Decimal | null;
  cashOutAmount: Prisma.Decimal | null;
  cashOutAt: Date | null;
  placedAt: Date;
  settledAt: Date | null;
  selections: {
    id: string;
    odds: Prisma.Decimal;
    result: $Enums.BetResult | null;
    selection: {
      id: string;
      name: string;
      detail: string | null;
      market: {
        id: string;
        kind: $Enums.MarketKind;
        title: string;
        line: Prisma.Decimal | null;
        event: {
          id: string;
          homeTeam: string;
          awayTeam: string;
          startTime: Date;
          status: $Enums.EventStatus;
          homeScore: number;
          awayScore: number;
          league: { id: string; code: string; name: string; sport: { id: string; code: string; name: string } };
        };
      };
    };
  }[];
}): BetView {
  return {
    id: bet.id,
    stake: number(bet.stake),
    totalOdds: number(bet.totalOdds),
    potentialPayout: number(bet.potentialPayout),
    status: bet.status,
    result: bet.result,
    payout: number(bet.payout),
    effectiveOdds: bet.effectiveOdds === null ? null : number(bet.effectiveOdds),
    cashOutAmount: bet.cashOutAmount === null ? null : number(bet.cashOutAmount),
    cashOutAt: bet.cashOutAt?.toISOString() ?? null,
    placedAt: bet.placedAt.toISOString(),
    settledAt: bet.settledAt?.toISOString() ?? null,
    selections: bet.selections.map((betSelection) => {
      const selection = betSelection.selection;
      const market = selection.market;
      const event = market.event;
      return {
        id: betSelection.id,
        selectionId: selection.id,
        name: selection.name,
        detail: selection.detail,
        odds: number(betSelection.odds),
        result: betSelection.result === null ? null : betSelection.result,
        marketId: market.id,
        marketKind: market.kind,
        marketTitle: market.title,
        marketLine: market.line === null ? null : number(market.line),
        eventId: event.id,
        eventName: `${event.homeTeam} vs ${event.awayTeam}`,
        homeTeam: event.homeTeam,
        awayTeam: event.awayTeam,
        startTime: event.startTime.toISOString(),
        eventStatus: event.status,
        homeScore: event.homeScore,
        awayScore: event.awayScore,
        league: event.league,
      };
    }),
  };
}

function parseScorePlan(plan: Prisma.JsonValue | null): ScorePlan | null {
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) return null;
  const scores = (plan as { scores?: unknown }).scores;
  if (!Array.isArray(scores)) return null;
  const parsed = scores.filter(
    (item): item is ScoreEvent =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as ScoreEvent).minute === "number" &&
      ((item as ScoreEvent).team === "home" || (item as ScoreEvent).team === "away"),
  );
  return { scores: parsed };
}

function scoresAt(plan: ScorePlan, elapsedMinutes: number): { home: number; away: number } {
  let home = 0;
  let away = 0;
  for (const score of plan.scores) {
    if (score.minute <= elapsedMinutes) {
      const value = score.value ?? 1;
      if (score.team === "home") home += value;
      else away += value;
    }
  }
  return { home, away };
}

@Injectable()
export class SportsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SportsService.name);
  private sweeper?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly progress: ProgressService,
  ) {}

  onModuleInit(): void {
    this.sweeper = setInterval(() => void this.tick().catch((error) => this.logger.error(error)), SWEEPER_MS);
    void this.tick().catch((error) => this.logger.error(error));
  }

  onModuleDestroy(): void {
    if (this.sweeper) clearInterval(this.sweeper);
  }

  private async tick(): Promise<void> {
    await this.advanceLiveEvents();
    await this.settleDueBets();
  }

  private async advanceLiveEvents(): Promise<void> {
    const now = new Date();
    const events = await this.prisma.sportsEvent.findMany({
      where: { status: { in: ["SCHEDULED", "IN_PROGRESS"] }, startTime: { lte: now } },
      take: 200,
    });

    for (const event of events) {
      const elapsedMinutes = Math.max(0, (now.getTime() - event.startTime.getTime()) / 60_000);
      const plan = parseScorePlan(event.scorePlan);
      const finished = elapsedMinutes >= event.durationMinutes;
      const scores = plan
        ? scoresAt(plan, finished ? event.durationMinutes : elapsedMinutes)
        : { home: event.homeScore, away: event.awayScore };

      if (finished) {
        await this.prisma.sportsEvent.update({
          where: { id: event.id },
          data: {
            status: "FINISHED",
            homeScore: scores.home,
            awayScore: scores.away,
            finishedAt: now,
            resultNote: event.resultNote ?? "Full time",
          },
        });
        await this.prisma.sportsMarket.updateMany({
          where: { eventId: event.id },
          data: { status: "RESOLVED" },
        });
        continue;
      }

      if (event.status === "SCHEDULED") {
        await this.prisma.sportsEvent.update({
          where: { id: event.id },
          data: { status: "IN_PROGRESS", homeScore: scores.home, awayScore: scores.away },
        });
      } else if (scores.home !== event.homeScore || scores.away !== event.awayScore) {
        await this.prisma.sportsEvent.update({
          where: { id: event.id },
          data: { homeScore: scores.home, awayScore: scores.away },
        });
      }

      // Live odds move a little on each sweep; the seeded value is the starting point.
      if (Math.random() < 0.6) await this.driftOdds(event.id);
    }
  }

  private async driftOdds(eventId: string): Promise<void> {
    const selections = await this.prisma.sportsSelection.findMany({
      where: { market: { eventId } },
      select: { id: true, odds: true },
    });
    for (const selection of selections) {
      if (Math.random() > 0.35) continue;
      const current = number(selection.odds);
      const next = round2(Math.min(50, Math.max(1.01, current * (0.97 + Math.random() * 0.06))));
      await this.prisma.sportsSelection.update({
        where: { id: selection.id },
        data: { previousOdds: selection.odds, odds: dollars(next * 100) },
      });
    }
  }

  async listEvents(options: {
    sport?: string;
    league?: string;
    status?: string;
    query?: string;
    limit?: number;
  } = {}): Promise<{ events: EventCard[]; sports: SportSummary[] }> {
    const rawStatus = (options.status ?? "ALL").toUpperCase();
    const statusMap: Record<string, $Enums.EventStatus | undefined> = {
      ALL: undefined,
      UPCOMING: "SCHEDULED",
      SCHEDULED: "SCHEDULED",
      LIVE: "IN_PROGRESS",
      IN_PROGRESS: "IN_PROGRESS",
      FINISHED: "FINISHED",
      ALL_FINISHED: "FINISHED",
    };
    const status = statusMap[rawStatus];
    if (rawStatus !== "ALL" && !status) throw new BadRequestException("Invalid event status");

    const limit = Math.min(Math.max(Number(options.limit ?? 60), 1), 200);
    const where: Prisma.SportsEventWhereInput = {};
    if (status) where.status = status;
    if (options.sport) where.league = { sport: { code: options.sport } };
    if (options.league) where.league = { code: options.league };
    if (options.query) {
      const query = options.query.trim();
      if (query) {
        where.OR = [
          { homeTeam: { contains: query, mode: "insensitive" } },
          { awayTeam: { contains: query, mode: "insensitive" } },
          { league: { name: { contains: query, mode: "insensitive" } } },
        ];
      }
    }

    const events = await this.prisma.sportsEvent.findMany({
      where,
      include: {
        league: { include: { sport: true } },
        markets: {
          include: { selections: true },
          orderBy: [{ kind: "asc" }, { line: "asc" }],
        },
      },
      orderBy: { startTime: status === undefined || status === "FINISHED" ? "desc" : "asc" },
      take: limit,
    });

    const sports = await this.prisma.sport.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { leagues: true } },
      },
    });

    return {
      events: events.map(serializeEvent),
      sports: sports.map((sport) => ({
        id: sport.id,
        code: sport.code,
        name: sport.name,
        leagueCount: sport._count.leagues,
      })),
    };
  }

  async getEvent(eventId: string): Promise<EventCard> {
    const event = await this.prisma.sportsEvent.findUnique({
      where: { id: eventId },
      include: {
        league: { include: { sport: true } },
        markets: { include: { selections: true }, orderBy: [{ kind: "asc" }, { line: "asc" }] },
      },
    });
    if (!event) throw new NotFoundException("Event not found");
    return serializeEvent(event);
  }

  async placeBet(
    userId: string,
    input: { stake: number; selectionIds: string[]; idempotencyKey: string; note?: string },
  ): Promise<BetView> {
    const existing = await this.prisma.sportsBet.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
      include: betInclude,
    });
    if (existing) return serializeBet(existing);

    const stake = Math.round(input.stake * 100) / 100;
    if (!Number.isFinite(stake) || stake < MIN_STAKE) {
      throw new BadRequestException(`Stake must be at least $${MIN_STAKE.toFixed(2)}`);
    }
    if (stake > MAX_STAKE) {
      throw new BadRequestException(`Stake cannot exceed $${MAX_STAKE.toFixed(2)}`);
    }
    if (Math.round(stake * 100) % 1 !== 0) {
      throw new BadRequestException("Stake can only use two decimals");
    }

    const requested = [...input.selectionIds];
    const selectionIds = [...new Set(requested)];
    if (selectionIds.length !== requested.length) {
      throw new BadRequestException("A selection can only appear once in a bet");
    }

    const selections = await this.prisma.sportsSelection.findMany({
      where: { id: { in: selectionIds } },
      include: {
        market: {
          include: {
            event: {
              include: { league: { include: { sport: true } } },
            },
          },
        },
      },
    });
    if (selections.length !== selectionIds.length) {
      throw new BadRequestException("One or more selections are unavailable");
    }

    for (const selection of selections) {
      if (selection.market.status !== "OPEN") {
        throw new BadRequestException(`${selection.market.title} is closed for betting`);
      }
      if (selection.market.event.status !== "SCHEDULED" && selection.market.event.status !== "IN_PROGRESS") {
        throw new BadRequestException("That event is no longer open for betting");
      }
    }

    const totalOdds = productOdds(selections.map((selection) => number(selection.odds)));
    const potentialPayout = round2(stake * totalOdds);
    const stakeCents = Math.round(stake * 100);
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId_accountType: { userId, accountType: "DEMO" } },
    });
    if (!wallet) throw new BadRequestException("Demo wallet not found");
    if (centsOf(wallet.balance) < stakeCents) throw new BadRequestException("Insufficient funds");

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const lockedWallet = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
        `;
        const balanceCents = centsOf(lockedWallet[0]?.balance);
        if (balanceCents < stakeCents) throw new BadRequestException("Insufficient funds");

        const bet = await tx.sportsBet.create({
          data: {
            userId,
            stake: dollars(stakeCents),
            totalOdds: new Prisma.Decimal(totalOdds.toFixed(2)),
            potentialPayout: dollars(Math.round(potentialPayout * 100)),
            idempotencyKey: input.idempotencyKey,
            note: input.note ?? null,
          },
          include: betInclude,
        });

        for (const selection of selections) {
          await tx.sportsBetSelection.create({
            data: {
              betId: bet.id,
              selectionId: selection.id,
              odds: new Prisma.Decimal(number(selection.odds).toFixed(2)),
            },
          });
        }

        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: dollars(balanceCents - stakeCents) },
        });
        await this.ledger.postJournal(tx, {
          userId,
          currency: wallet.currency,
          type: "SPORTS_BET",
          memo: `Sports bet ${bet.id}`,
          amountMicros: -BigInt(stakeCents) * 10_000n,
          refType: "SPORTS_BET",
          refId: bet.id,
          idempotencyKey: `${bet.id}:stake`,
        });

        const finalBet = await tx.sportsBet.findUnique({ where: { id: bet.id }, include: betInclude });
        return serializeBet(finalBet!);
      });
      await this.recordActionSafely(userId, result.id);
      return result;
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw error;
    }
  }

  async myBets(userId: string, status: string = "open"): Promise<BetView[]> {
    const normalized = status.toLowerCase();
    const where: Prisma.SportsBetWhereInput = { userId };
    if (normalized === "open") where.status = "OPEN";
    else if (normalized === "cashed") where.status = "CASHED_OUT";
    else if (normalized === "settled") where.status = { in: ["SETTLED", "VOID"] };

    const bets = await this.prisma.sportsBet.findMany({
      where,
      include: betInclude,
      orderBy: { placedAt: "desc" },
      take: 100,
    });
    return bets.map(serializeBet);
  }

  async getBet(userId: string, betId: string): Promise<BetView> {
    const bet = await this.prisma.sportsBet.findUnique({
      where: { id: betId, userId },
      include: betInclude,
    });
    if (!bet) throw new NotFoundException("Bet not found");
    return serializeBet(bet);
  }

  async cashOut(userId: string, betId: string): Promise<BetView> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status FROM "SportsBet" WHERE id = ${betId} AND "userId" = ${userId} FOR UPDATE
      `;
      const bet = locked[0];
      if (!bet) throw new NotFoundException("Bet not found");
      if (bet.status !== "OPEN") throw new BadRequestException("This bet is not open for cash-out");

      const full = await tx.sportsBet.findUnique({ where: { id: betId }, include: betInclude });
      if (!full) throw new NotFoundException("Bet not found");

      const eventIds = [...new Set(full.selections.map((selection) => selection.selection.market.eventId))];
      const events = await tx.sportsEvent.findMany({
        where: { id: { in: eventIds } },
        select: { id: true, status: true },
      });
      if (events.some((event) => ["FINISHED", "ABANDONED", "CANCELLED"].includes(event.status))) {
        throw new BadRequestException("This bet is ready for settlement");
      }

      const currentOdds = productOdds(full.selections.map((selection) => number(selection.selection.odds)));
      const quote = cashOutQuote(number(full.stake), currentOdds);

      const wallet = await tx.wallet.findUnique({
        where: { userId_accountType: { userId, accountType: "DEMO" } },
      });
      if (!wallet) throw new BadRequestException("Demo wallet not found");
      const lockedWallet = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
        SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
      `;
      const balanceCents = centsOf(lockedWallet[0]?.balance);
      const quoteCents = Math.round(quote * 100);
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: dollars(balanceCents + quoteCents) },
      });
      await this.ledger.postJournal(tx, {
        userId,
        currency: wallet.currency,
        type: "SPORTS_CASHOUT",
        memo: `Cash-out ${full.id}`,
        amountMicros: BigInt(quoteCents) * 10_000n,
        refType: "SPORTS_BET",
        refId: full.id,
        idempotencyKey: `${full.id}:cashout`,
      });

      const updated = await tx.sportsBet.update({
        where: { id: full.id },
        data: {
          status: "CASHED_OUT",
          cashOutAmount: dollars(quoteCents),
          cashOutAt: new Date(),
          payout: dollars(quoteCents),
        },
        include: betInclude,
      });
      return serializeBet(updated);
    });
  }

  async finishEvent(
    _adminId: string,
    eventId: string,
    input: { homeScore: number; awayScore: number; note?: string },
  ): Promise<EventCard> {
    const event = await this.prisma.sportsEvent.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException("Event not found");
    if (event.status === "FINISHED") throw new BadRequestException("Event is already finished");
    if (event.status === "ABANDONED" || event.status === "CANCELLED") {
      throw new BadRequestException("That event is already closed");
    }

    await this.prisma.sportsEvent.update({
      where: { id: eventId },
      data: {
        status: "FINISHED",
        homeScore: input.homeScore,
        awayScore: input.awayScore,
        finishedAt: new Date(),
        resultNote: input.note ?? "Final",
      },
    });
    await this.prisma.sportsMarket.updateMany({
      where: { eventId },
      data: { status: "RESOLVED" },
    });
    await this.settleDueBets();
    return this.getEvent(eventId);
  }

  async abandonEvent(
    _adminId: string,
    eventId: string,
    reason: string,
  ): Promise<EventCard> {
    const event = await this.prisma.sportsEvent.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException("Event not found");
    if (event.status === "FINISHED") throw new BadRequestException("Event is already finished");

    await this.prisma.sportsEvent.update({
      where: { id: eventId },
      data: {
        status: "ABANDONED",
        finishedAt: new Date(),
        resultNote: reason,
      },
    });
    await this.prisma.sportsMarket.updateMany({
      where: { eventId },
      data: { status: "CANCELLED" },
    });
    await this.settleDueBets();
    return this.getEvent(eventId);
  }

  async settleDueBets(): Promise<number> {
    const candidates = await this.prisma.sportsBet.findMany({
      where: { status: "OPEN" },
      select: { id: true },
      take: 200,
    });
    let settled = 0;
    for (const candidate of candidates) {
      const settledBet = await this.settleBet(candidate.id);
      if (settledBet) settled += 1;
    }
    return settled;
  }

  private async settleBet(betId: string): Promise<boolean> {
    const ok = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status FROM "SportsBet" WHERE id = ${betId} FOR UPDATE
      `;
      const current = locked[0];
      if (!current || current.status !== "OPEN") return false;

      const bet = await tx.sportsBet.findUnique({ where: { id: betId }, include: betInclude });
      if (!bet || bet.status !== "OPEN") return false;

      const eventIds = [...new Set(bet.selections.map((selection) => selection.selection.market.eventId))];
      const events = await tx.sportsEvent.findMany({
        where: { id: { in: eventIds } },
        select: { id: true, status: true, homeScore: true, awayScore: true },
      });
      if (events.some((event) => !["FINISHED", "ABANDONED", "CANCELLED"].includes(event.status))) {
        return false;
      }

      const marketsByEvent = new Map<string, EngineMarket[]>();
      for (const betSelection of bet.selections) {
        const selection = betSelection.selection;
        const market = selection.market;
        const list = marketsByEvent.get(market.eventId) ?? [];
        list.push({
          id: market.id,
          kind: market.kind,
          line: market.line === null ? null : number(market.line),
          selections: market.selections.map((item) => ({ id: item.id, name: item.name })),
        });
        marketsByEvent.set(market.eventId, list);
      }

      const outcomes = new Map<string, SelectionOutcome>();
      for (const event of events) {
        const markets = marketsByEvent.get(event.id) ?? [];
        const resolved = resolveEventSelections({
          markets,
          homeScore: event.homeScore,
          awayScore: event.awayScore,
          eventStatus: event.status as "FINISHED" | "ABANDONED" | "CANCELLED",
        });
        for (const [selectionId, outcome] of resolved) outcomes.set(selectionId, outcome);
      }

      const result = settleBet({
        stake: number(bet.stake),
        totalOdds: number(bet.totalOdds),
        selections: bet.selections.map((betSelection) => ({
          odds: number(betSelection.odds),
          result: outcomes.get(betSelection.selection.id) ?? "VOID",
        })),
      });

      await tx.sportsBet.update({
        where: { id: betId },
        data: {
          status: "SETTLED",
          result: result.result,
          payout: dollars(Math.round(result.payout * 100)),
          effectiveOdds: result.effectiveOdds === null ? null : new Prisma.Decimal(result.effectiveOdds.toFixed(2)),
          settledAt: new Date(),
        },
      });

      for (const betSelection of bet.selections) {
        const outcome = outcomes.get(betSelection.selection.id) ?? "VOID";
        await tx.sportsBetSelection.update({
          where: { id: betSelection.id },
          data: { result: outcome },
        });
        await tx.sportsSelection.update({
          where: { id: betSelection.selection.id },
          data: { result: outcome },
        });
      }

      if (result.result === "WON" || result.result === "PUSH" || result.result === "VOID") {
        const wallet = await tx.wallet.findUnique({
          where: { userId_accountType: { userId: bet.userId, accountType: "DEMO" } },
        });
        if (!wallet) throw new BadRequestException("Demo wallet not found");
        const lockedWallet = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
        `;
        const balanceCents = centsOf(lockedWallet[0]?.balance);
        const payoutCents = Math.round(result.payout * 100);
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: dollars(balanceCents + payoutCents) },
        });
        await this.ledger.postJournal(tx, {
          userId: bet.userId,
          currency: wallet.currency,
          type: result.result === "WON" ? "SPORTS_WIN" : "SPORTS_REFUND",
          memo: `${result.result} ${bet.id}`,
          amountMicros: BigInt(payoutCents) * 10_000n,
          refType: "SPORTS_BET",
          refId: bet.id,
          idempotencyKey: `${bet.id}:settlement`,
        });
      }

      return true;
    });
    if (ok) await this.recordSettlementSafely(betId);
    return ok;
  }

  private async recordActionSafely(userId: string, betId: string) {
    try {
      await this.progress.recordAction(userId, {
        key: `sports:${betId}:open`,
        action: "sports",
        refType: "SPORTS_BET",
        refId: betId,
      });
    } catch (error) {
      console.error("[progress] sports action award failed", error);
    }
  }

  private async recordSettlementSafely(betId: string) {
    try {
      const bet = await this.prisma.sportsBet.findUnique({
        where: { id: betId },
        select: { userId: true, result: true },
      });
      if (!bet || bet.result === "PENDING") return;
      await this.progress.recordSettlement(bet.userId, {
        key: `sports:${betId}:settle`,
        action: "sports",
        won: bet.result === "WON",
        refType: "SPORTS_BET",
        refId: betId,
      });
    } catch (error) {
      console.error("[progress] sports settlement award failed", error);
    }
  }
}