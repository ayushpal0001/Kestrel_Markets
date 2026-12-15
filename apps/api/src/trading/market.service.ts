import { Injectable, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const BASE_PRICES: Record<string, number> = {
  "BTC/USD": 67420,
  "ETH/USD": 3284.1,
  "XRP/USD": 0.5284,
  "SOL/USD": 172.4,
  "EUR/USD": 1.0842,
  "GBP/USD": 1.2718,
  "USD/JPY": 156.42,
  "GOLD/USD": 2388.4,
  "SILVER/USD": 31.86,
  "COPPER/USD": 4.42,
  "WTI OIL/USD": 74.12,
  "BRENT OIL/USD": 79.6,
  "US500": 5231.5,
  "US100": 21456.3,
  "EU50": 5182.7,
  "JP225": 39850.2,
  "AAPL": 214.56,
  "MSFT": 468.12,
  "TSLA": 286.4,
  "AMZN": 231.8,
  "NVDA": 148.9,
};

const VOLATILITY: Record<string, number> = {
  CRYPTO: 0.0018,
  FOREX: 0.00065,
  COMMODITY: 0.0012,
  STOCK: 0.0011,
  INDEX: 0.0009,
};

function gaussian(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

@Injectable()
export class MarketService implements OnModuleInit {
  private readonly prices = new Map<string, number>();
  private readonly seq = new Map<string, number>();
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const assets = await this.prisma.asset.findMany({ where: { status: "ENABLED" } });
    for (const asset of assets) {
      const last = await this.prisma.tick.findFirst({
        where: { assetId: asset.id },
        orderBy: { seq: "desc" },
      });
      if (last) {
        this.prices.set(asset.id, Number(last.price));
        this.seq.set(asset.id, last.seq);
      } else {
        const price = BASE_PRICES[asset.symbol] ?? 100;
        await this.prisma.tick.create({ data: { assetId: asset.id, seq: 0, price } });
        this.prices.set(asset.id, price);
        this.seq.set(asset.id, 0);
      }
    }
    this.running = true;
    this.timer = setInterval(() => void this.step(), 500);
  }

  async onModuleDestroy(): Promise<void> {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
  }

  private async step(): Promise<void> {
    if (!this.running) return;
    const assets = await this.prisma.asset.findMany({
      where: { status: "ENABLED" },
      select: { id: true, symbol: true, category: true },
    });
    for (const asset of assets) {
      const previous = this.prices.get(asset.id) ?? BASE_PRICES[asset.symbol] ?? 100;
      const sigma = VOLATILITY[asset.category] ?? 0.001;
      const price = Math.max(0.0000001, previous * (1 + 0.0000001 + gaussian() * sigma * Math.sqrt(0.5)));
      const nextSeq = (this.seq.get(asset.id) ?? 0) + 1;
      this.prices.set(asset.id, price);
      this.seq.set(asset.id, nextSeq);
      await this.prisma.tick.create({ data: { assetId: asset.id, seq: nextSeq, price } }).catch(() => undefined);
    }
  }

  async getAsset(symbol: string) {
    return this.prisma.asset.findUnique({ where: { symbol } });
  }

  async getTicks(symbol: string, limit = 300) {
    const asset = await this.getAsset(symbol);
    if (!asset) return [];
    const ticks = await this.prisma.tick.findMany({
      where: { assetId: asset.id },
      orderBy: { seq: "desc" },
      take: Math.min(Math.max(limit, 10), 1000),
    });
    return ticks.reverse().map((tick) => ({
      seq: tick.seq,
      price: Number(tick.price),
      createdAt: tick.createdAt.toISOString(),
    }));
  }

  async getCandles(symbol: string, intervalSeconds = 5, limit = 200) {
    const asset = await this.getAsset(symbol);
    if (!asset) return [];
    const ticks = await this.prisma.tick.findMany({
      where: { assetId: asset.id },
      orderBy: { seq: "desc" },
      take: Math.max(limit * 4, 400),
    });
    if (ticks.length === 0) return [];
    const bucketMs = intervalSeconds * 1000;
    const buckets = new Map<number, { open: number; high: number; low: number; close: number; count: number }>();
    for (const tick of ticks) {
      const openAt = Math.floor(tick.createdAt.getTime() / bucketMs) * bucketMs;
      const current = buckets.get(openAt) ?? { open: Number(tick.price), high: Number(tick.price), low: Number(tick.price), close: Number(tick.price), count: 0 };
      current.high = Math.max(current.high, Number(tick.price));
      current.low = Math.min(current.low, Number(tick.price));
      current.close = Number(tick.price);
      current.count += 1;
      buckets.set(openAt, current);
    }
    return Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .slice(-limit)
      .map(([openAt, candle]) => ({
        time: new Date(openAt).toISOString(),
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.count,
      }));
  }
}