import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentUser } from "../common/current-user.decorator";
import { Public } from "../common/jwt-auth.guard";
import { MarketsService } from "./markets.service";
import { placeOrderSchema } from "./markets.dto";

@Controller("markets")
@Public()
export class MarketsController {
  constructor(private readonly markets: MarketsService) {}

  @Get()
  list(
    @Query("status") status?: string,
    @Query("category") category?: string,
    @Query("query") query?: string,
    @Query("limit") limit?: string,
  ) {
    return this.markets.listMarkets({ status, category, query, limit: limit ? Number(limit) : undefined });
  }

  @Get(":slug")
  detail(@Param("slug") slug: string, @CurrentUser("id") userId?: string) {
    return this.markets.getMarket(slug, userId);
  }
}

@Controller()
export class OrdersController {
  constructor(private readonly markets: MarketsService) {}

  @Post("markets/:slug/orders")
  place(
    @CurrentUser("id") userId: string,
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(placeOrderSchema)) body: any,
  ) {
    return this.markets.placeOrder(userId, slug, body);
  }

  @Get("orders")
  mine(@CurrentUser("id") userId: string, @Query("status") status?: string) {
    return this.markets.myOrders(userId, status);
  }

  @Get("markets/:slug/my")
  marketMine(@CurrentUser("id") userId: string, @Param("slug") slug: string) {
    return this.markets.getMarket(slug, userId);
  }

  @Delete("orders/:id")
  cancel(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.markets.cancelOrder(userId, id);
  }

  @Get("positions")
  positions(@CurrentUser("id") userId: string, @Query("marketId") marketId?: string) {
    return this.markets.positions(userId, marketId);
  }
}