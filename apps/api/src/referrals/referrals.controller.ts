import { BadRequestException, Controller, Get, Param, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../common/current-user.decorator";
import { Public } from "../common/public.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ReferralsService } from "./referrals.service";

@Controller("referral")
@UseGuards(JwtAuthGuard)
export class ReferralController {
  constructor(private readonly referrals: ReferralsService) {}

  @Get("me")
  me(@CurrentUser("id") userId: string) {
    return this.referrals.dashboard(userId);
  }

  @Public()
  @Get("validate/:code")
  validate(@Param("code") code: string) {
    if (!code || code.length > 64) throw new BadRequestException("Invalid referral code");
    return this.referrals.validate(code);
  }
}