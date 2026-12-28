import { Controller, Get, Param, Post, Query, Body, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod.pipe";
import { ChatService } from "./chat.service";

const sendSchema = z.object({ body: z.string().trim().min(1).max(1000) });

@Controller("chat")
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get("rooms")
  rooms(@CurrentUser("id") userId: string) {
    return this.chat.listRooms(userId);
  }

  @Get("rooms/:slug/messages")
  messages(
    @CurrentUser("id") userId: string,
    @Param("slug") slug: string,
    @Query("limit") limit?: string,
    @Query("before") before?: string,
  ) {
    return this.chat.listMessages(userId, slug, Number(limit ?? 50), before);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post("rooms/:slug/messages")
  send(
    @CurrentUser("id") userId: string,
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(sendSchema)) body: { body: string },
  ) {
    return this.chat.send(userId, slug, body.body);
  }

  @Post("rooms/:slug/read")
  markRead(@CurrentUser("id") userId: string, @Param("slug") slug: string) {
    return this.chat.markRead(userId, slug);
  }
}