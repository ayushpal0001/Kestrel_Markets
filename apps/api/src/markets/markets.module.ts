import { Module } from "@nestjs/common";
import { MarketsController, OrdersController } from "./markets.controller";
import { MarketsService } from "./markets.service";

@Module({
  controllers: [MarketsController, OrdersController],
  providers: [MarketsService],
  exports: [MarketsService],
})
export class MarketsModule {}