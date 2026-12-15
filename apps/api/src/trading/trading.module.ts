import { Module } from "@nestjs/common";
import { MarketController, TradingController } from "./trading.controller";
import { MarketService } from "./market.service";
import { TradingService } from "./trading.service";

@Module({
  controllers: [MarketController, TradingController],
  providers: [MarketService, TradingService],
})
export class TradingModule {}