import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentUser, CurrentSession } from "../common/current-user.decorator";
import { changePasswordSchema, profileUpdateSchema, settingsUpdateSchema } from "../auth/auth.dto";
import { UsersService } from "./users.service";
import { DemoService } from "../demo/demo.service";

@Controller("users")
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly demo: DemoService,
  ) {}

  @Get("me")
  me(@CurrentUser("id") userId: string) {
    return this.users.me(userId);
  }

  @Patch("me")
  updateProfile(@CurrentUser("id") userId: string, @Body(new ZodValidationPipe(profileUpdateSchema)) body: any) {
    return this.users.updateProfile(userId, body);
  }

  @Patch("me/settings")
  updateSettings(@CurrentUser("id") userId: string, @Body(new ZodValidationPipe(settingsUpdateSchema)) body: any) {
    return this.users.updateSettings(userId, body);
  }

  @Post("me/change-password")
  changePassword(
    @CurrentUser("id") userId: string,
    @CurrentSession() session: any,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: { currentPassword: string; newPassword: string },
  ) {
    return this.users.changePassword(userId, session.id, body.currentPassword, body.newPassword);
  }

  @Get("me/ledger")
  ledger(@CurrentUser("id") userId: string, @Query("limit") limit?: string, @Query("before") before?: string) {
    return this.users.ledger(userId, Number(limit ?? 20), before);
  }

  @Get("me/trades")
  trades(
    @CurrentUser("id") userId: string,
    @Query("limit") limit?: string,
    @Query("assetId") assetId?: string,
    @Query("status") status?: string,
  ) {
    return this.users.trades(userId, Number(limit ?? 20), assetId, status);
  }

  @Get("demo/balances")
  demoBalances(@CurrentUser("id") userId: string) {
    return this.demo.balances(userId);
  }

  @Post("demo/reset")
  resetDemo(@CurrentUser("id") userId: string) {
    return this.demo.reset(userId);
  }
}