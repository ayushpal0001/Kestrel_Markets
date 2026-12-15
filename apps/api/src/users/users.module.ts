import { Module } from "@nestjs/common";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";
import { DemoService } from "../demo/demo.service";

@Module({
  controllers: [UsersController],
  providers: [UsersService, DemoService],
})
export class UsersModule {}