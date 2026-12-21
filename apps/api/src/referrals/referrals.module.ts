import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { ReferralController } from "./referrals.controller";
import { ReferralsService } from "./referrals.service";

@Module({
  imports: [LedgerModule],
  controllers: [ReferralController],
  providers: [ReferralsService],
  exports: [ReferralsService],
})
export class ReferralsModule {}