import { Controller, Get, Post, Body, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { CurrentUser } from "../common/current-user.decorator";
import { Public } from "../common/public.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod.pipe";
import { PerksService } from "./perks.service";

const redeemSchema = z.object({ code: z.string().min(1).max(64) });

@Controller("loyalty")
@UseGuards(JwtAuthGuard)
export class LoyaltyController {
  constructor(private readonly perks: PerksService) {}

  @Get("me")
  me(@CurrentUser("id") userId: string) {
    return this.perks.loyaltySnapshot(userId);
  }
}

@Controller("affiliate")
@UseGuards(JwtAuthGuard)
export class AffiliateController {
  constructor(private readonly perks: PerksService) {}

  @Get("me")
  me(@CurrentUser("id") userId: string) {
    return this.perks.affiliateSnapshot(userId);
  }
}

@Controller("promo")
export class PromotionsController {
  constructor(private readonly perks: PerksService) {}

  @Public()
  @Get()
  list() {
    return this.perks.listPromos();
  }

  @UseGuards(JwtAuthGuard)
  @Post("redeem")
  redeem(@CurrentUser("id") userId: string, @Body(new ZodValidationPipe(redeemSchema)) body: { code: string }) {
    return this.perks.redeemPromo(userId, body.code);
  }
}