import { Injectable, Logger, Module, OnModuleInit } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { LoyaltyController, AffiliateController, PromotionsController } from "./perks.controller";
import { PerksService } from "./perks.service";

@Injectable()
export class PerksSweeper implements OnModuleInit {
  private readonly logger = new Logger(PerksSweeper.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly perks: PerksService) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.perks.sweep().catch((error) => this.logger.error("Perks sweep failed", error));
    }, 5 * 60_000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}

@Module({
  imports: [LedgerModule],
  controllers: [LoyaltyController, AffiliateController, PromotionsController],
  providers: [PerksService, PerksSweeper],
  exports: [PerksService],
})
export class PerksModule {}