import { Controller, Get, Post, Query, Body, Param, Sse, UseGuards } from "@nestjs/common";
import { Observable } from "rxjs";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentUser } from "../common/current-user.decorator";
import { env } from "../config/env";
import { CasinoService } from "./casino.service";
import { placeRoundSchema, startCrashSchema, type StartCrashInput, type PlaceTableBetInput, placeTableBetSchema } from "./casino.dto";

@Controller("casino")
export class CasinoController {
  constructor(private readonly casino: CasinoService) {}

  @Get("config")
  config() {
    return { harshMode: env.harshMode, lossRate: env.lossRate };
  }

  @Get("provably-fair")
  fairly(@CurrentUser("id") userId: string) {
    return this.casino.provablyFair(userId);
  }

  @Get("history")
  history(@CurrentUser("id") userId: string, @Query("limit") limit?: string) {
    return this.casino.history(userId, limit ? Number(limit) : 20);
  }

  @Get("tables")
  tables() {
    return this.casino.tables();
  }

  @Post("tables/:tableId/bets")
  playTable(
    @CurrentUser("id") userId: string,
    @Param("tableId") tableId: string,
    @Body(new ZodValidationPipe(placeTableBetSchema)) body: PlaceTableBetInput,
  ) {
    return this.casino.playTable(userId, tableId, body.bet, body.idempotencyKey);
  }

  @Get("tables/:tableId/bets")
  tableHistory(@CurrentUser("id") userId: string, @Param("tableId") tableId: string, @Query("limit") limit?: string) {
    return this.casino.tableHistory(userId, tableId, limit ? Number(limit) : 20);
  }

  @Get("feed")
  feed(@Query("limit") limit?: string) {
    return this.casino.feed(limit ? Number(limit) : 20);
  }

  @Post("rounds")
  play(
    @CurrentUser("id") userId: string,
    @Body(new ZodValidationPipe(placeRoundSchema)) body: any,
  ) {
    return this.casino.placeRound(userId, body);
  }

  @Post("crash")
  startCrash(
    @CurrentUser("id") userId: string,
    @Body(new ZodValidationPipe(startCrashSchema)) body: StartCrashInput,
  ) {
    return this.casino.startCrash(userId, body);
  }

  @Post("crash/:id/cashout")
  cashOut(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.casino.cashoutCrash(userId, id);
  }

  @Get("crash/current")
  currentCrash(@CurrentUser("id") userId: string) {
    return this.casino.currentCrash(userId);
  }

  @Get("crash/:id")
  getCrash(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.casino.getCrash(userId, id);
  }

  @Sse("crash/:id/stream")
  crashStream(@CurrentUser("id") userId: string, @Param("id") id: string): Observable<{ data: unknown }> {
    return this.casino.streamCrash(userId, id);
  }
}