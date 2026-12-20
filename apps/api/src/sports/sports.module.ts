import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { AdminSportsController, SportsBetsController, SportsController } from "./sports.controller";
import { SportsService } from "./sports.service";

@Module({
  controllers: [SportsController, SportsBetsController, AdminSportsController],
  imports: [LedgerModule],
  providers: [SportsService],
  exports: [SportsService],
})
export class SportsModule {}