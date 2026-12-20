import { Module } from "@nestjs/common";
import { LedgerModule } from "../ledger/ledger.module";
import { DemoService } from "./demo.service";

@Module({
  imports: [LedgerModule],
  providers: [DemoService],
  exports: [DemoService],
})
export class DemoModule {}