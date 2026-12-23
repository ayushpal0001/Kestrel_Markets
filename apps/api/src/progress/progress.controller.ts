import { Controller, Get, Post } from "@nestjs/common";
import { CurrentUser } from "../common/current-user.decorator";
import { ProgressService } from "./progress.service";

@Controller("progress")
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get("me")
  me(@CurrentUser("id") userId: string) {
    return this.progress.getProgress(userId);
  }

  @Post("check-in")
  checkIn(@CurrentUser("id") userId: string) {
    return this.progress.checkIn(userId);
  }
}