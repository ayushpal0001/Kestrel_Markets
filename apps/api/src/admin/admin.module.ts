import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminJwtGuard } from "./admin.guard";
import { AdminService } from "./admin.service";
import { MarketsModule } from "../markets/markets.module";
import { PerksModule } from "../perks/perks.module";

@Module({
  imports: [MarketsModule, PerksModule],
  controllers: [AdminController],
  providers: [AdminService, AdminJwtGuard],
})
export class AdminModule {}