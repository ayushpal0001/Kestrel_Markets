import { Module } from "@nestjs/common";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";
import { DemoModule } from "../demo/demo.module";
import { LedgerModule } from "../ledger/ledger.module";

@Module({
  imports: [DemoModule, LedgerModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}