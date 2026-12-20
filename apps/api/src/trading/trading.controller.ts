import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { Public } from "../common/public.decorator";
import { env } from "../config/env";
import { MarketService } from "./market.service";
import { TradingService } from "./trading.service";
import { placeTradeSchema } from "./trading.dto";

@Controller("trading")
@Public()
export class MarketController {
  constructor(private readonly market: MarketService) {}

  @Get("market/:symbol/ticks")
  ticks(@Param("symbol") symbol: string, @Query("limit") limit?: string) {
    return this.market.getTicks(symbol, Number(limit ?? 300));
  }

  @Get("market/:symbol/candles")
  candles(@Param("symbol") symbol: string, @Query("interval") interval?: string, @Query("limit") limit?: string) {
    return this.market.getCandles(symbol, Number(interval ?? 5), Number(limit ?? 200));
  }
}

@Controller("trades")
@UseGuards(JwtAuthGuard)
export class TradingController {
  constructor(private readonly trading: TradingService) {}

  @Get("config")
  config() {
    return { harshMode: env.harshMode, lossRate: env.lossRate };
  }

  @Post()
  place(
    @CurrentUser("id") userId: string,
    @Body(new ZodValidationPipe(placeTradeSchema)) body: any,
  ) {
    return this.trading.place(userId, body);
  }

  @Get()
  mine(
    @CurrentUser("id") userId: string,
    @Query("limit") limit?: string,
    @Query("status") status?: string,
    @Query("assetId") assetId?: string,
  ) {
    return this.trading.mine(userId, Number(limit ?? 50), status, assetId);
  }

  @Get(":id")
  one(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.trading.one(userId, id);
  }
}