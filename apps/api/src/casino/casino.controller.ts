import { Controller, Get, Post, Query, Body, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentUser } from "../common/current-user.decorator";
import { env } from "../config/env";
import { CasinoService } from "./casino.service";
import { placeRoundSchema } from "./casino.dto";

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

  @Post("rounds")
  play(
    @CurrentUser("id") userId: string,
    @Body(new ZodValidationPipe(placeRoundSchema)) body: any,
  ) {
    return this.casino.placeRound(userId, body);
  }
}