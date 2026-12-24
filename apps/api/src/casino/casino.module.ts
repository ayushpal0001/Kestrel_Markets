import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { ProgressModule } from "../progress/progress.module";
import { CasinoController } from "./casino.controller";
import { CasinoService } from "./casino.service";
import { MockTableProvider } from "./provider/mock-table.provider";

@Module({
  controllers: [CasinoController],
  imports: [LedgerModule, ProgressModule],
  providers: [CasinoService, MockTableProvider],
  exports: [CasinoService],
})
export class CasinoModule {}