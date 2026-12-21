import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { MarketController, TradingController } from "./trading.controller";
import { MarketService } from "./market.service";
import { ReferralsModule } from "../referrals/referrals.module";
import { TradingService } from "./trading.service";

@Module({
  controllers: [MarketController, TradingController],
  imports: [LedgerModule, ReferralsModule],
  providers: [MarketService, TradingService],
})
export class TradingModule {}