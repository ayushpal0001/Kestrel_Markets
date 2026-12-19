import { BadRequestException, ForbiddenException, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { Prisma, $Enums } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { matchIncoming, type OrderBook, type RestingOrder } from "./matching.engine";

const MIN_ORDER_CENTS = 100; // $1.00
const MAX_ORDER_CENTS = 1_000_000; // $10,000.00
const SWEEPER_MS = 15_000;

const dollars = (cents: number): Prisma.Decimal => new Prisma.Decimal(cents).div(100);
const centsOf = (value: Prisma.Decimal | number | string | unknown): number => Math.round(Number(value) * 100);
const sharesOf = (value: Prisma.Decimal | number | string): number => Number(value);

interface PositionGroup {
  userId: string;
  marketId: string;
  outcomeId: string;
  shares: number;
  netCost: number;
}

@Injectable()
export class MarketsService implements OnModuleInit {
  private readonly logger = new Logger(MarketsService.name);
  private sweeper?: NodeJS.Timeout;
  private readonly locks = new Map<string, Promise<unknown>>();

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    this.sweeper = setInterval(() => void this.closeExpiredMarkets().catch(() => undefined), SWEEPER_MS);
    void this.closeExpiredMarkets().catch(() => undefined);
  }

  onModuleDestroy(): void {
    if (this.sweeper) clearInterval(this.sweeper);
  }

  /** Serialize writes per market so concurrent requests cannot double-spend or re-match. */
  private withMarketLock<T>(marketId: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(marketId) ?? Promise.resolve();
    const run = previous.then(fn, fn);
    this.locks.set(
      marketId,
      run.catch(() => undefined),
    );
    return run;
  }

  async listMarkets(options: { status?: string; category?: string; query?: string; limit?: number } = {}) {
    const status = (options.status ?? "OPEN").toUpperCase();
    if (!["ALL", "OPEN", "CLOSED", "RESOLVED", "CANCELLED"].includes(status)) {
      throw new BadRequestException("Invalid market status");
    }
    const limit = Math.min(Math.max(Number(options.limit ?? 50), 1), 100);
    const where: any = {};
    if (status !== "ALL") where.status = status;
    if (options.category) where.category = options.category;
    if (options.query) {
      where.OR = [
        { title: { contains: options.query, mode: "insensitive" } },
        { slug: { contains: options.query, mode: "insensitive" } },
      ];
    }
    const markets = await this.prisma.market.findMany({
      where,
      include: { outcomes: true },
      orderBy: { endTime: "asc" },
      take: limit,
    });
    const decorated = await this.decorateMarkets(markets);
    return decorated.map((market) => ({
      id: market.id,
      slug: market.slug,
      title: market.title,
      description: market.description,
      category: market.category,
      status: market.status,
      endTime: market.endTime.toISOString(),
      resolvedOutcomeId: market.resolvedOutcomeId,
      outcomes: market.outcomes.map((outcome) => ({
        id: outcome.id,
        label: outcome.label,
        ordinal: outcome.ordinal,
        price: market.prices[outcome.id]?.mid ?? market.prices[outcome.id]?.last ?? null,
        lastPrice: market.prices[outcome.id]?.last ?? null,
        bestBid: market.prices[outcome.id]?.bestBid ?? null,
        bestAsk: market.prices[outcome.id]?.bestAsk ?? null,
        volume: market.prices[outcome.id]?.volume ?? "0",
        openOrders: market.prices[outcome.id]?.openOrders ?? 0,
      })),
      volume: market.volume,
    }));
  }

  async getMarket(slug: string, userId?: string) {
    const market = await this.prisma.market.findUnique({
      where: { slug },
      include: { outcomes: true },
    });
    if (!market) throw new BadRequestException("Market not found");

    const decorated = await this.decorateMarkets([market]);
    const view = decorated[0];
    const [myOrders, positions, trades] = await Promise.all([
      userId
        ? this.prisma.order.findMany({
            where: { marketId: market.id, userId },
            include: { outcome: true },
            orderBy: { createdAt: "desc" },
            take: 100,
          })
        : Promise.resolve([]),
      userId ? this.positions(userId, market.id) : Promise.resolve([]),
      this.prisma.orderFill.findMany({
        where: { marketId: market.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          outcome: true,
          takerOrder: {
            include: {
              user: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);

    return {
      id: market.id,
      slug: market.slug,
      title: market.title,
      description: market.description,
      category: market.category,
      status: market.status,
      endTime: market.endTime.toISOString(),
      resolvedOutcomeId: market.resolvedOutcomeId,
      resolvedAt: market.resolvedAt?.toISOString() ?? null,
      resolutionSource: market.resolutionSource,
      book: await this.loadBookView(market.id, market.outcomes.map((outcome) => outcome.id)),
      volume: trades.reduce((sum, fill) => sum + Number(fill.amount), 0),
      outcomes: view.outcomes.map((outcome) => ({
        id: outcome.id,
        label: outcome.label,
        ordinal: outcome.ordinal,
        price: view.prices[outcome.id]?.mid ?? view.prices[outcome.id]?.last ?? null,
        lastPrice: view.prices[outcome.id]?.last ?? null,
        bestBid: view.prices[outcome.id]?.bestBid ?? null,
        bestAsk: view.prices[outcome.id]?.bestAsk ?? null,
        volume: view.prices[outcome.id]?.volume ?? "0",
        openOrders: view.prices[outcome.id]?.openOrders ?? 0,
      })),
      trades: trades.map((fill: any) => ({
        id: fill.id,
        price: Math.round(Number(fill.price) * 100),
        amount: Number(fill.amount),
        shares: Number(fill.shares),
        outcomeId: fill.outcomeId,
        outcomeLabel: fill.outcome.label,
        side: fill.takerOrder.side,
        yours: fill.takerOrder.userId === userId,
        user: fill.takerOrder.userId === userId ? "You" : fill.takerOrder.user.name,
        createdAt: fill.createdAt.toISOString(),
      })),
      myOrders: myOrders.map((order: any) => this.serializeOrder(order)),
      positions: userId ? await this.positions(userId, market.id) : [],
    };
  }

  async placeOrder(userId: string, slug: string, input: any) {
    return this.withMarketLockBySlug(slug, async () => {
      const market = await this.prisma.market.findUnique({
        where: { slug },
        include: { outcomes: true },
      });
      if (!market) throw new BadRequestException("Market not found");
      if (market.status !== "OPEN") throw new BadRequestException("Market is not open for orders");
      if (market.endTime.getTime() <= Date.now()) throw new BadRequestException("Market has closed");

      const outcome = market.outcomes.find((item) => item.id === input.outcomeId);
      if (!outcome) throw new BadRequestException("Outcome is not part of this market");

      const side = input.side as "BUY" | "SELL";
      const type = (input.type ?? "LIMIT") as "LIMIT" | "MARKET";
      const amountCents = Math.round(Number(input.amount) * 100);
      if (!Number.isFinite(amountCents) || amountCents < MIN_ORDER_CENTS || amountCents > MAX_ORDER_CENTS) {
        throw new BadRequestException(`Order amount must be between $1.00 and $10,000.00`);
      }
      if (side === "SELL" && type === "MARKET") {
        throw new BadRequestException("Market sells are not supported; place a limit sell instead");
      }

      let priceCents: number | null = null;
      if (type === "LIMIT") {
        priceCents = Math.round(Number(input.price));
        if (!Number.isFinite(priceCents ?? NaN) || (priceCents as number) < 1 || (priceCents as number) > 99) {
          throw new BadRequestException("Limit price must be between 1 and 99 cents");
        }
      }

      const existing = await this.prisma.order.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
        include: { outcome: true, market: true },
      });
      if (existing) return this.serializeOrder(existing, true);

      const wallet = await this.prisma.wallet.findUnique({
        where: { userId_accountType: { userId, accountType: "DEMO" } },
      });
      if (!wallet) throw new BadRequestException("Wallet not found");

      if (side === "SELL") {
        const position = await this.positionFor(userId, market.id, outcome.id);
        const maxShares = amountCents / (priceCents as number);
        if (position.shares + 1e-9 < maxShares) {
          throw new BadRequestException("You do not have enough shares to sell that amount at this price");
        }
      }

      try {
        return await this.prisma.$transaction(async (tx) => {
          const lockedMarket = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM "Market" WHERE id = ${market.id} FOR UPDATE
          `;
          if (lockedMarket.length === 0) throw new BadRequestException("Market not found");

          const lockedWallet = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
            SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
          `;
          if (lockedWallet.length === 0) throw new BadRequestException("Wallet not found");
          let balanceCents = centsOf(lockedWallet[0].balance);
          if (side === "BUY" && balanceCents < amountCents) {
            throw new BadRequestException("Insufficient funds");
          }

          const book = await this.loadBook(tx, market.id, outcome.id);
          const incoming: RestingOrder = {
            id: `pending-${userId}-${input.idempotencyKey}`,
            outcomeId: outcome.id,
            side,
            type,
            price: priceCents,
            amountCents,
            remainingCents: amountCents,
            remainingShares: type === "LIMIT" ? Math.round((amountCents / (priceCents as number)) * 1e6) / 1e6 : 0,
            seq: Date.now(),
          };

          const result = matchIncoming(book, incoming);
          const filledAmountCents = result.fills.reduce((sum, fill) => sum + fill.amountCents, 0);
          const filledShares = result.fills.reduce((sum, fill) => sum + fill.shares, 0);
          const status: $Enums.OrderStatus =
            result.rest !== null ? (filledAmountCents > 0 ? "PARTIALLY_FILLED" : "OPEN") : "FILLED";

          const taker = await tx.order.create({
            data: {
              marketId: market.id,
              userId,
              outcomeId: outcome.id,
              side,
              type,
              price: priceCents === null ? null : dollars(priceCents),
              amount: dollars(amountCents),
              filledAmount: dollars(filledAmountCents),
              sharesFilled: new Prisma.Decimal(filledShares.toFixed(6)),
              status,
              idempotencyKey: input.idempotencyKey,
            },
            include: { outcome: true, market: true },
          });

          for (const fill of result.fills) {
            await tx.orderFill.create({
              data: {
                marketId: market.id,
                outcomeId: outcome.id,
                takerOrderId: taker.id,
                makerOrderId: fill.makerOrderId,
                price: dollars(fill.price),
                amount: dollars(fill.amountCents),
                shares: new Prisma.Decimal(fill.shares.toFixed(6)),
              },
            });

            const maker = await tx.order.findUnique({ where: { id: fill.makerOrderId } });
            if (maker) {
              const makerFilledCents = centsOf(maker.filledAmount) + fill.amountCents;
              const makerShares = sharesOf(maker.sharesFilled) + fill.shares;
              const makerStatus: $Enums.OrderStatus =
                centsOf(maker.amount) - makerFilledCents <= 0 ? "FILLED" : "PARTIALLY_FILLED";
              await tx.order.update({
                where: { id: maker.id },
                data: {
                  filledAmount: dollars(makerFilledCents),
                  sharesFilled: new Prisma.Decimal(makerShares.toFixed(6)),
                  status: makerStatus,
                },
              });
            }

            if (side === "SELL") {
              const newBalance = balanceCents + fill.amountCents;
              await tx.wallet.update({
                where: { id: wallet.id },
                data: { balance: dollars(newBalance) },
              });
              await tx.ledgerEntry.create({
                data: {
                  userId,
                  accountType: "DEMO",
                  type: "MARKET_ORDER",
                  amount: dollars(fill.amountCents),
                  balanceAfter: dollars(newBalance),
                  currency: wallet.currency,
                  refType: "ORDER_FILL",
                  refId: taker.id,
                  idempotencyKey: `${taker.id}:fill:${fill.makerOrderId}`,
                },
              });
              balanceCents = newBalance;
            }
          }

          if (side === "BUY") {
            const newBalance = balanceCents - amountCents;
            await tx.wallet.update({ where: { id: wallet.id }, data: { balance: dollars(newBalance) } });
            await tx.ledgerEntry.create({
              data: {
                userId,
                accountType: "DEMO",
                type: "MARKET_ORDER",
                amount: dollars(-amountCents),
                balanceAfter: dollars(newBalance),
                currency: wallet.currency,
                refType: "ORDER",
                refId: taker.id,
                idempotencyKey: `${taker.id}:hold`,
              },
            });
            balanceCents = newBalance;
          }

          if (result.rest === null && filledAmountCents < amountCents && side === "BUY") {
            // Market order ran out of liquidity: refund the unfilled portion.
            const refund = amountCents - filledAmountCents;
            const newBalance = balanceCents + refund;
            await tx.wallet.update({ where: { id: wallet.id }, data: { balance: dollars(newBalance) } });
            await tx.ledgerEntry.create({
              data: {
                userId,
                accountType: "DEMO",
                type: "MARKET_REFUND",
                amount: dollars(refund),
                balanceAfter: dollars(newBalance),
                currency: wallet.currency,
                refType: "ORDER",
                refId: taker.id,
                idempotencyKey: `${taker.id}:refund`,
              },
            });
            balanceCents = newBalance;
          }

          const finalOrder = await tx.order.findUnique({
            where: { id: taker.id },
            include: { outcome: true, market: true, takerFills: true },
          });
          return this.serializeOrder(finalOrder!, true);
        });
      } catch (error) {
        if (error instanceof Error && error.message === "Insufficient funds") throw new BadRequestException("Insufficient funds");
        throw error;
      }
    });
  }

  async cancelOrder(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { outcome: true, market: true },
    });
    if (!order) throw new BadRequestException("Order not found");
    if (order.status === "FILLED" || order.status === "CANCELLED") {
      throw new BadRequestException("Order is already closed");
    }

    const remainingCents = centsOf(order.amount) - centsOf(order.filledAmount);
    if (remainingCents <= 0) {
      await this.prisma.order.update({ where: { id: order.id }, data: { status: "FILLED" } });
      return this.serializeOrder(order);
    }

    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId_accountType: { userId, accountType: "DEMO" } },
      });
      if (!wallet) throw new BadRequestException("Wallet not found");

      if (order.side === "BUY" && remainingCents > 0) {
        const locked = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
        `;
        if (locked.length === 0) throw new BadRequestException("Wallet not found");
        const balanceCents = centsOf(locked[0].balance);
        const newBalance = balanceCents + remainingCents;
        await tx.wallet.update({ where: { id: wallet.id }, data: { balance: dollars(newBalance) } });
        await tx.ledgerEntry.create({
          data: {
            userId,
            accountType: "DEMO",
            type: "MARKET_REFUND",
            amount: dollars(remainingCents),
            balanceAfter: dollars(newBalance),
            currency: wallet.currency,
            refType: "ORDER",
            refId: order.id,
            idempotencyKey: `${order.id}:cancel-refund`,
          },
        });
      }

      const updated = await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
      return this.serializeOrder(updated);
    });
  }

  async myOrders(userId: string, status?: string) {
    const openOnly = status !== "all" && status !== "history";
    const orders = await this.prisma.order.findMany({
      where: openOnly
        ? { userId, status: { in: ["OPEN", "PARTIALLY_FILLED"] } }
        : { userId },
      include: { outcome: true, market: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return orders.map((order) => this.serializeOrder(order));
  }

  async positions(userId: string, marketId?: string) {
    const fills = await this.prisma.orderFill.findMany({
      where: marketId ? { marketId, takerOrder: { userId } } : { takerOrder: { userId } },
      include: {
        market: true,
        outcome: true,
        takerOrder: { select: { userId: true, side: true } },
      },
    });
    const grouped = this.groupPositions(fills);
    return Promise.all(grouped.map((position) => this.enrichPosition(position)));
  }

  private async enrichPosition(position: PositionGroup) {
    const market = await this.prisma.market.findUnique({
      where: { id: position.marketId },
      include: { outcomes: true },
    });
    const outcome = market?.outcomes.find((item) => item.id === position.outcomeId);
    const prices = await this.priceFor(position.marketId, position.outcomeId);
    const winning = market?.status === "RESOLVED" && market.resolvedOutcomeId === position.outcomeId;
    const settled = market?.status === "RESOLVED" || market?.status === "CANCELLED";
    const value =
      market?.status === "CANCELLED"
        ? Math.max(position.netCost, 0)
        : settled
          ? winning
            ? position.shares
            : 0
          : position.shares * (prices.mid ?? prices.last ?? 0) / 100;
    return {
      marketId: position.marketId,
      marketSlug: market?.slug,
      marketTitle: market?.title,
      marketStatus: market?.status,
      endTime: market?.endTime.toISOString(),
      outcomeId: position.outcomeId,
      outcomeLabel: outcome?.label,
      shares: position.shares,
      netCost: position.netCost,
      value: Number(value.toFixed(2)),
      unrealized: Number((value - position.netCost).toFixed(2)),
      settled,
      payout: settled && winning ? Number(position.shares.toFixed(2)) : 0,
    };
  }

  private async positionFor(userId: string, marketId: string, outcomeId: string) {
    const fills = await this.prisma.orderFill.findMany({
      where: { marketId, outcomeId, takerOrder: { userId } },
      include: { takerOrder: { select: { userId: true, side: true } } },
    });
    return this.groupPositions(fills)[0] ?? { userId, marketId, outcomeId, shares: 0, netCost: 0 };
  }

  private groupPositions(
    fills: Array<{
      marketId: string;
      outcomeId: string;
      shares: Prisma.Decimal;
      amount: Prisma.Decimal;
      takerOrder: { userId: string; side: $Enums.OrderSide };
    }>,
  ): PositionGroup[] {
    const grouped = new Map<string, PositionGroup>();
    for (const fill of fills) {
      const key = `${fill.takerOrder.userId}|${fill.marketId}:${fill.outcomeId}`;
      const entry =
        grouped.get(key) ??
        { userId: fill.takerOrder.userId, marketId: fill.marketId, outcomeId: fill.outcomeId, shares: 0, netCost: 0 };
      const sign = fill.takerOrder.side === "BUY" ? 1 : -1;
      entry.shares = Number((entry.shares + Number(fill.shares) * sign).toFixed(6));
      entry.netCost = Number((entry.netCost + Number(fill.amount) * sign).toFixed(2));
      grouped.set(key, entry);
    }
    return Array.from(grouped.values());
  }

  private async loadBook(tx: Prisma.TransactionClient, marketId: string, outcomeId: string): Promise<OrderBook> {
    const orders = await tx.order.findMany({
      where: { marketId, outcomeId, status: { in: ["OPEN", "PARTIALLY_FILLED"] } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    const resting: RestingOrder[] = orders.map((order, index) => {
      const priceCents = Math.round(Number(order.price) * 100);
      const remainingCents = Math.max(0, centsOf(order.amount) - centsOf(order.filledAmount));
      return {
        id: order.id,
        outcomeId,
        side: order.side as "BUY" | "SELL",
        type: (order.type ?? "LIMIT") as "LIMIT" | "MARKET",
        price: priceCents,
        amountCents: centsOf(order.amount),
        remainingCents,
        remainingShares: priceCents > 0 ? Math.round((remainingCents / priceCents) * 1e6) / 1e6 : 0,
        seq: order.createdAt.getTime() * 1000 + index,
      };
    });
    return { bids: resting.filter((order) => order.side === "BUY"), asks: resting.filter((order) => order.side === "SELL") };
  }

  private async priceFor(marketId: string, outcomeId: string) {
    const [orders, lastFill] = await Promise.all([
      this.prisma.order.findMany({
        where: { marketId, outcomeId, status: { in: ["OPEN", "PARTIALLY_FILLED"] } },
        select: { side: true, price: true, amount: true, filledAmount: true },
      }),
      this.prisma.orderFill.findFirst({
        where: { marketId, outcomeId },
        orderBy: { createdAt: "desc" },
        select: { price: true },
      }),
    ]);
    const bids = orders.filter((order) => order.side === "BUY").map((order) => Math.round(Number(order.price) * 100));
    const asks = orders.filter((order) => order.side === "SELL").map((order) => Math.round(Number(order.price) * 100));
    const bestBid = bids.length > 0 ? Math.max(...bids) : null;
    const bestAsk = asks.length > 0 ? Math.min(...asks) : null;
    const mid = bestBid !== null && bestAsk !== null ? Math.round((bestBid + bestAsk) / 2) : bestBid ?? bestAsk;
    const last = lastFill ? Math.round(Number(lastFill.price) * 100) : null;
    return { bestBid, bestAsk, mid, last };
  }

  private async loadBookView(marketId: string, outcomeIds: string[]) {
    const orders = await this.prisma.order.findMany({
      where: { marketId, status: { in: ["OPEN", "PARTIALLY_FILLED"] } },
      orderBy: [{ side: "asc" }, { price: "asc" }, { createdAt: "asc" }],
      select: { outcomeId: true, side: true, price: true, amount: true, filledAmount: true },
    });
    const book: Record<string, { bids: { price: number; amount: number }[]; asks: { price: number; amount: number }[] }> = {};
    for (const orderId of outcomeIds) book[orderId] = { bids: [], asks: [] };
    for (const order of orders) {
      const entry = book[order.outcomeId];
      if (!entry) continue;
      const price = Math.round(Number(order.price) * 100);
      const amount = Math.max(0, Number(order.amount) - Number(order.filledAmount));
      if (order.side === "BUY") entry.bids.push({ price, amount });
      else entry.asks.push({ price, amount });
    }
    for (const outcomeId of outcomeIds) {
      const entry = book[outcomeId];
      entry.bids.sort((a, b) => b.price - a.price);
      entry.asks.sort((a, b) => a.price - b.price);
      entry.bids = entry.bids.slice(0, 10);
      entry.asks = entry.asks.slice(0, 10);
    }
    return book;
  }

  private async decorateMarkets<T extends { id: string; outcomes: unknown[] }>(markets: T[]) {
    const prices: Record<string, Record<string, any>> = {};
    const volume: Record<string, number> = {};
    for (const market of markets) {
      const marketOutcomes = await this.prisma.marketOutcome.findMany({ where: { marketId: market.id } });
      const ids = marketOutcomes.map((outcome) => outcome.id);
      const [orders, fills] = await Promise.all([
        this.prisma.order.findMany({
          where: { marketId: market.id, status: { in: ["OPEN", "PARTIALLY_FILLED"] } },
          select: { outcomeId: true, side: true, price: true },
        }),
        this.prisma.orderFill.findMany({
          where: { marketId: market.id },
          orderBy: { createdAt: "asc" },
          select: { outcomeId: true, price: true, amount: true },
        }),
      ]);
      volume[market.id] = fills.reduce((sum, fill) => sum + Number(fill.amount), 0);
      for (const outcomeId of ids) {
        const bids = orders.filter((order) => order.outcomeId === outcomeId && order.side === "BUY").map((order) => Math.round(Number(order.price) * 100));
        const asks = orders.filter((order) => order.outcomeId === outcomeId && order.side === "SELL").map((order) => Math.round(Number(order.price) * 100));
        const bestBid = bids.length > 0 ? Math.max(...bids) : null;
        const bestAsk = asks.length > 0 ? Math.min(...asks) : null;
        const mid = bestBid !== null && bestAsk !== null ? Math.round((bestBid + bestAsk) / 2) : bestBid ?? bestAsk;
        const outcomeFills = fills.filter((fill) => fill.outcomeId === outcomeId);
        prices[market.id] ??= {};
        prices[market.id][outcomeId] = {
          bestBid,
          bestAsk,
          mid,
          last: outcomeFills.length > 0 ? Math.round(Number(outcomeFills[outcomeFills.length - 1].price) * 100) : null,
          volume: outcomeFills.reduce((sum, fill) => sum + Number(fill.amount), 0),
          openOrders: orders.filter((order) => order.outcomeId === outcomeId).length,
        };
      }
    }
    return markets.map((market) => ({ ...market, prices: prices[market.id] ?? {}, volume: volume[market.id] ?? 0 }));
  }

  private serializeOrder(order: any, includeFills = false) {
    return {
      id: order.id,
      marketId: order.marketId,
      marketSlug: order.market?.slug,
      marketTitle: order.market?.title,
      outcomeId: order.outcomeId,
      outcomeLabel: order.outcome?.label,
      side: order.side,
      type: order.type,
      price: order.price === null ? null : Math.round(Number(order.price) * 100),
      amount: Number(order.amount),
      filledAmount: Number(order.filledAmount),
      sharesFilled: Number(order.sharesFilled),
      remainingAmount: Number(order.amount) - Number(order.filledAmount),
      status: order.status,
      idempotencyKey: order.idempotencyKey,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      fills: includeFills
        ? (order.takerFills ?? []).map((fill: any) => ({
            id: fill.id,
            price: Math.round(Number(fill.price) * 100),
            amount: Number(fill.amount),
            shares: Number(fill.shares),
            makerOrderId: fill.makerOrderId,
            outcomeId: fill.outcomeId,
            createdAt: fill.createdAt.toISOString(),
          }))
        : undefined,
    };
  }

  private async closeExpiredMarkets(): Promise<void> {
    const expired = await this.prisma.market.findMany({
      where: { status: "OPEN", endTime: { lte: new Date() } },
      select: { id: true },
    });
    for (const market of expired) {
      try {
        await this.withMarketLock(market.id, async () => {
          const current = await this.prisma.market.findUnique({ where: { id: market.id } });
          if (!current || current.status !== "OPEN") return;
          await this.prisma.market.update({ where: { id: market.id }, data: { status: "CLOSED" } });
          await this.closeOpenOrders(market.id);
        });
      } catch (error) {
        this.logger.error(`Failed to close market ${market.id}`, error instanceof Error ? error.stack : undefined);
      }
    }
  }

  private async closeOpenOrders(marketId: string): Promise<void> {
    const orders = await this.prisma.order.findMany({
      where: { marketId, status: { in: ["OPEN", "PARTIALLY_FILLED"] } },
      include: { outcome: true },
    });
    for (const order of orders) {
      const remainingCents = centsOf(order.amount) - centsOf(order.filledAmount);
      if (remainingCents <= 0) {
        await this.prisma.order.update({ where: { id: order.id }, data: { status: "FILLED" } });
        continue;
      }
      if (order.side === "BUY") {
        const wallet = await this.prisma.wallet.findUnique({
          where: { userId_accountType: { userId: order.userId, accountType: "DEMO" } },
        });
        if (wallet) {
          const balanceCents = centsOf(wallet.balance) + remainingCents;
          await this.prisma.wallet.update({ where: { id: wallet.id }, data: { balance: dollars(balanceCents) } });
          await this.prisma.ledgerEntry.create({
            data: {
              userId: order.userId,
              accountType: "DEMO",
              type: "MARKET_REFUND",
              amount: dollars(remainingCents),
              balanceAfter: dollars(balanceCents),
              currency: wallet.currency,
              refType: "ORDER",
              refId: order.id,
              idempotencyKey: `${order.id}:expiry-refund`,
            },
          });
        }
      }
      await this.prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    }
  }

  async resolveMarket(adminId: string, marketId: string, outcomeId: string, source: string) {
    return this.withMarketLock(marketId, async () => {
      return this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM "Market" WHERE id = ${marketId} FOR UPDATE
        `;
        const market = locked[0];
        if (!market) throw new BadRequestException("Market not found");
        if (market.status === "RESOLVED") throw new BadRequestException("Market is already resolved");
        if (market.status === "CANCELLED") throw new BadRequestException("Market is cancelled");

        const outcome = await tx.marketOutcome.findFirst({ where: { id: outcomeId, marketId } });
        if (!outcome) throw new BadRequestException("Outcome is not part of this market");

        await this.closeOpenOrders(marketId);

        const fills = await tx.orderFill.findMany({
          where: { marketId },
          include: { takerOrder: { select: { userId: true, side: true } } },
        });
        const grouped = this.groupPositions(fills);
        const wallets = new Map<string, { id: string; balance: unknown; currency: string }>();

        for (const position of grouped) {
          if (position.shares <= 0) continue;
          const payoutCents = Math.round(position.shares * 100);
          if (payoutCents <= 0) continue;

          let wallet = wallets.get(position.userId);
          if (!wallet) {
            const found = await tx.wallet.findUnique({
              where: { userId_accountType: { userId: position.userId, accountType: "DEMO" } },
            });
            if (!found) continue;
            wallet = { id: found.id, balance: found.balance, currency: found.currency };
            wallets.set(position.userId, wallet);
          }
          const lockedWallet = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
            SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
          `;
          if (lockedWallet.length === 0) continue;
          const balanceCents = centsOf(lockedWallet[0].balance) + payoutCents;
          await tx.wallet.update({ where: { id: wallet.id }, data: { balance: dollars(balanceCents) } });
          await tx.ledgerEntry.create({
            data: {
              userId: position.userId,
              accountType: "DEMO",
              type: "MARKET_REDEEM",
              amount: dollars(payoutCents),
              balanceAfter: dollars(balanceCents),
              currency: wallet.currency,
              refType: "MARKET",
              refId: marketId,
              idempotencyKey: `${marketId}:redeem:${position.userId}:${position.outcomeId}`,
            },
          });
        }

        const updated = await tx.market.update({
          where: { id: marketId },
          data: {
            status: "RESOLVED",
            resolvedOutcomeId: outcome.id,
            resolvedAt: new Date(),
            resolvedById: adminId,
            resolutionSource: source,
          },
          include: { outcomes: true },
        });
        return updated;
      });
    });
  }

  async cancelMarket(adminId: string, marketId: string) {
    return this.withMarketLock(marketId, async () => {
      return this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM "Market" WHERE id = ${marketId} FOR UPDATE
        `;
        const market = locked[0];
        if (!market) throw new BadRequestException("Market not found");
        if (market.status === "CANCELLED") throw new BadRequestException("Market is already cancelled");
        if (market.status === "RESOLVED") throw new BadRequestException("Resolved markets cannot be cancelled");

        await this.closeOpenOrders(marketId);

        const fills = await tx.orderFill.findMany({
          where: { marketId },
          include: { takerOrder: { select: { userId: true, side: true } } },
        });
        const grouped = this.groupPositions(fills);
        for (const position of grouped) {
          if (position.netCost <= 0) continue;
          const wallet = await tx.wallet.findUnique({
            where: { userId_accountType: { userId: position.userId, accountType: "DEMO" } },
          });
          if (!wallet) continue;
          const refundCents = Math.round(position.netCost * 100);
          const lockedWallet = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
            SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
          `;
          if (lockedWallet.length === 0) continue;
          const balanceCents = centsOf(lockedWallet[0].balance) + refundCents;
          await tx.wallet.update({ where: { id: wallet.id }, data: { balance: dollars(balanceCents) } });
          await tx.ledgerEntry.create({
            data: {
              userId: position.userId,
              accountType: "DEMO",
              type: "MARKET_REFUND",
              amount: dollars(refundCents),
              balanceAfter: dollars(balanceCents),
              currency: wallet.currency,
              refType: "MARKET",
              refId: marketId,
              idempotencyKey: `${marketId}:refund:${position.userId}:${position.outcomeId}`,
            },
          });
        }

        return tx.market.update({
          where: { id: marketId },
          data: { status: "CANCELLED", resolvedAt: new Date(), resolutionSource: "admin-cancel" },
        });
      });
    });
  }

  private async withMarketLockBySlug(slug: string, fn: () => Promise<unknown>): Promise<unknown> {
    const market = await this.prisma.market.findUnique({ where: { slug }, select: { id: true } });
    if (!market) throw new BadRequestException("Market not found");
    return this.withMarketLock(market.id, fn);
  }
}