import { Body, Controller, Param, Post, UseGuards } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentAdmin } from "../common/current-user.decorator";
import { Public } from "../common/jwt-auth.guard";
import { AdminJwtGuard } from "./admin.guard";
import { AdminService } from "./admin.service";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Post("auth/login")
  @Public()
  login(@Body(new ZodValidationPipe(loginSchema)) body: { email: string; password: string }) {
    return this.admin.login(body.email, body.password);
  }

  @Post("markets/:id/resolve")
  @Public()
  @UseGuards(AdminJwtGuard)
  resolve(
    @CurrentAdmin("id") adminId: string,
    @Param("id") marketId: string,
    @Body("outcomeId") outcomeId: string,
  ) {
    return this.admin.resolve(adminId, marketId, outcomeId, "admin");
  }

  @Post("markets/:id/cancel")
  @Public()
  @UseGuards(AdminJwtGuard)
  cancel(@CurrentAdmin("id") adminId: string, @Param("id") marketId: string) {
    return this.admin.cancel(adminId, marketId);
  }
}