import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { CasinoController } from "./casino.controller";
import { CasinoService } from "./casino.service";

@Module({
  controllers: [CasinoController],
  imports: [LedgerModule],
  providers: [CasinoService],
  exports: [CasinoService],
})
export class CasinoModule {}