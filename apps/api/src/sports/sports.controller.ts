import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentAdmin } from "../common/current-user.decorator";
import { CurrentUser } from "../common/current-user.decorator";
import { AdminJwtGuard } from "../admin/admin.guard";
import { Public } from "../common/jwt-auth.guard";
import { SportsService } from "./sports.service";
import { finishEventSchema, placeSportsBetSchema } from "./sports.dto";

@Controller("sports")
@Public()
export class SportsController {
  constructor(private readonly sports: SportsService) {}

  @Get()
  list(
    @Query("sport") sport?: string,
    @Query("league") league?: string,
    @Query("status") status?: string,
    @Query("q") query?: string,
    @Query("limit") limit?: string,
  ) {
    return this.sports.listEvents({
      sport,
      league,
      status,
      query,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get("events/:id")
  event(@Param("id") id: string) {
    return this.sports.getEvent(id);
  }
}

@Controller()
export class SportsBetsController {
  constructor(private readonly sports: SportsService) {}

  @Get("sports/bets")
  mine(@CurrentUser("id") userId: string, @Query("status") status?: string) {
    return this.sports.myBets(userId, status ?? "open");
  }

  @Get("sports/bets/:id")
  one(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.sports.getBet(userId, id);
  }

  @Post("sports/bets")
  place(
    @CurrentUser("id") userId: string,
    @Body(new ZodValidationPipe(placeSportsBetSchema)) body: {
      stake: number;
      selectionIds: string[];
      idempotencyKey: string;
      note?: string;
    },
  ) {
    return this.sports.placeBet(userId, body);
  }

  @Post("sports/bets/:id/cashout")
  cashout(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.sports.cashOut(userId, id);
  }
}

@Controller("admin/sports")
export class AdminSportsController {
  constructor(private readonly sports: SportsService) {}

  @Post("events/:id/finish")
  @Public()
  @UseGuards(AdminJwtGuard)
  finish(
    @CurrentAdmin("id") adminId: string,
    @Param("id") eventId: string,
    @Body(new ZodValidationPipe(finishEventSchema)) body: { homeScore: number; awayScore: number; note?: string },
  ) {
    return this.sports.finishEvent(adminId, eventId, body);
  }

  @Post("events/:id/abandon")
  @Public()
  @UseGuards(AdminJwtGuard)
  abandon(
    @CurrentAdmin("id") adminId: string,
    @Param("id") eventId: string,
    @Body("reason") reason: string,
  ) {
    return this.sports.abandonEvent(adminId, eventId, reason);
  }
}