import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { MarketsController, OrdersController } from "./markets.controller";
import { MarketsService } from "./markets.service";

@Module({
  controllers: [MarketsController, OrdersController],
  imports: [LedgerModule],
  providers: [MarketsService],
  exports: [MarketsService],
})
export class MarketsModule {}