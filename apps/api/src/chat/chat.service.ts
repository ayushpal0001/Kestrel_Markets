import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

type ChatAuthor = { name: string };

export type ChatMessageDto = {
  id: string;
  seq: number;
  body: string;
  createdAt: string;
  mine: boolean;
  sender: { id: string; name: string; initials: string };
};

export type ChatRoomDto = {
  slug: string;
  name: string;
  description: string | null;
  tone: string;
  messageCount: number;
  lastMessage: ChatMessageDto | null;
  unread: number;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  private toMessage(row: { id: string; seq: number; body: string; createdAt: Date; userId: string; user: ChatAuthor }, viewerId: string): ChatMessageDto {
    return {
      id: row.id,
      seq: row.seq,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      mine: row.userId === viewerId,
      sender: { id: row.userId, name: row.user.name, initials: initials(row.user.name) },
    };
  }

  async listRooms(viewerId: string): Promise<{ rooms: ChatRoomDto[] }> {
    const rooms = await this.prisma.chatRoom.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { messages: true } },
        messages: {
          orderBy: { seq: "desc" },
          take: 1,
          select: { id: true, seq: true, body: true, createdAt: true, userId: true, user: { select: { name: true } } },
        },
      },
    });
    const reads = await this.prisma.chatReadState.findMany({ where: { userId: viewerId }, select: { roomId: true, lastReadSeq: true } });
    const readByRoom = new Map(reads.map((read) => [read.roomId, read.lastReadSeq]));

    return {
      rooms: rooms.map((room) => {
        const last = room.messages[0];
        return {
          slug: room.slug,
          name: room.name,
          description: room.description,
          tone: room.tone,
          messageCount: room._count.messages,
          lastMessage: last ? this.toMessage(last, viewerId) : null,
          unread: Math.max(0, room.lastSeq - (readByRoom.get(room.id) ?? 0)),
        };
      }),
    };
  }

  async listMessages(viewerId: string, slug: string, limit: number, before?: string): Promise<{
    room: { slug: string; name: string; lastSeq: number; unread: number };
    messages: ChatMessageDto[];
    hasMore: boolean;
  }> {
    const room = await this.prisma.chatRoom.findUnique({ where: { slug } });
    if (!room) throw new NotFoundException("Chat room not found");

    const pageSize = Math.min(Math.max(Number.isFinite(limit) ? Math.trunc(limit) : 50, 1), 100);
    let rows: Array<{ id: string; seq: number; body: string; createdAt: Date; userId: string; user: ChatAuthor }>;

    if (before) {
      const anchor = await this.prisma.chatMessage.findUnique({ where: { id: before }, select: { seq: true, roomId: true } });
      if (!anchor || anchor.roomId !== room.id) throw new BadRequestException("Invalid cursor");
      rows = await this.prisma.chatMessage.findMany({
        where: { roomId: room.id, seq: { lt: anchor.seq } },
        orderBy: { seq: "desc" },
        take: pageSize + 1,
        include: { user: { select: { name: true } } },
      });
    } else {
      rows = await this.prisma.chatMessage.findMany({
        where: { roomId: room.id },
        orderBy: { seq: "desc" },
        take: pageSize + 1,
        include: { user: { select: { name: true } } },
      });
    }

    const hasMore = rows.length > pageSize;
    const page = (hasMore ? rows.slice(0, pageSize) : rows).reverse();

    const read = await this.prisma.chatReadState.findUnique({ where: { userId_roomId: { userId: viewerId, roomId: room.id } } });
    const unread = Math.max(0, room.lastSeq - (read?.lastReadSeq ?? 0));

    return {
      room: { slug: room.slug, name: room.name, lastSeq: room.lastSeq, unread },
      messages: page.map((row) => this.toMessage(row, viewerId)),
      hasMore,
    };
  }

  async send(viewerId: string, slug: string, body: string): Promise<ChatMessageDto> {
    const room = await this.prisma.chatRoom.findUnique({ where: { slug } });
    if (!room) throw new NotFoundException("Chat room not found");

    const text = body.trim();
    if (!text) throw new BadRequestException("Message cannot be empty");
    if (text.length > 1000) throw new BadRequestException("Message must be 1000 characters or fewer");

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.chatRoom.update({ where: { id: room.id }, data: { lastSeq: { increment: 1 } }, select: { lastSeq: true } });
      const row = await tx.chatMessage.create({
        data: { roomId: room.id, userId: viewerId, seq: updated.lastSeq, body: text },
        include: { user: { select: { name: true } } },
      });
      return this.toMessage(row, viewerId);
    });
  }

  async markRead(viewerId: string, slug: string): Promise<{ slug: string; lastReadSeq: number; unread: number }> {
    const room = await this.prisma.chatRoom.findUnique({ where: { slug }, select: { id: true, slug: true, lastSeq: true } });
    if (!room) throw new NotFoundException("Chat room not found");

    await this.prisma.chatReadState.upsert({
      where: { userId_roomId: { userId: viewerId, roomId: room.id } },
      create: { userId: viewerId, roomId: room.id, lastReadSeq: room.lastSeq },
      update: { lastReadSeq: room.lastSeq },
    });

    return { slug: room.slug, lastReadSeq: room.lastSeq, unread: 0 };
  }
}