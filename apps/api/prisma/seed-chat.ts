import { PrismaClient } from "@prisma/client";

type ChatSeedAuthor = "alice" | "marcus";

/**
 * Demo chat rooms and welcome messages. Safe to run repeatedly: rooms are
 * upserted and messages are only written into a room that is still empty.
 */
export async function seedChat(prisma: PrismaClient): Promise<void> {
  const chatRooms = [
    { slug: "general", name: "General", description: "Demo chat for everyone in the workspace.", tone: "violet" },
    { slug: "trading", name: "Trading", description: "The demo terminal, order books and settlement.", tone: "green" },
    { slug: "sports", name: "Sports", description: "Simulated fixtures, lines and cash-out quotes.", tone: "gold" },
    { slug: "casino", name: "Casino", description: "Demo tables and provably fair games.", tone: "red" },
  ];
  for (const room of chatRooms) {
    await prisma.chatRoom.upsert({ where: { slug: room.slug }, update: {}, create: room });
  }

  const [alice, marcus] = await Promise.all([
    prisma.user.findUnique({ where: { email: "alice@kestrel.dev" }, select: { id: true } }),
    prisma.user.findUnique({ where: { email: "marcus@kestrel.dev" }, select: { id: true } }),
  ]);

  const chatSeeds: Record<string, Array<{ author: ChatSeedAuthor; body: string }>> = {
    general: [
      { author: "alice", body: "Welcome to the demo workspace. Balances are virtual and prices are simulated." },
      { author: "marcus", body: "Real-money deposits and withdrawals stay off until licensing and providers are in place." },
    ],
    trading: [
      { author: "alice", body: "The market page shows the order book, tape and rules before you place anything." },
      { author: "marcus", body: "Settlement uses the persisted tick at expiry, not a client price." },
    ],
    sports: [
      { author: "marcus", body: "Fixtures are simulated and scores advance on a timer; results are not live data." },
      { author: "alice", body: "Cash-out quotes include the book margin, so they sit below the raw odds." },
    ],
    casino: [
      { author: "alice", body: "Every demo round is provably fair: the seed is committed before the bet." },
      { author: "marcus", body: "Hard mode lowers win chances for the demo; it is not a real-money odds table." },
    ],
  };

  for (const [slug, messages] of Object.entries(chatSeeds)) {
    const room = await prisma.chatRoom.findUnique({ where: { slug }, select: { id: true } });
    if (!room) continue;
    const existing = await prisma.chatMessage.count({ where: { roomId: room.id } });
    if (existing > 0) continue;
    let seq = 0;
    for (const message of messages) {
      const author = message.author === "alice" ? alice : marcus;
      if (!author) continue;
      seq += 1;
      await prisma.chatMessage.create({ data: { roomId: room.id, userId: author.id, seq, body: message.body } });
    }
    if (seq > 0) await prisma.chatRoom.update({ where: { id: room.id }, data: { lastSeq: seq } });
  }
}

if (process.argv[1]?.includes("seed-chat.ts")) {
  const prisma = new PrismaClient();
  seedChat(prisma)
    .then(() => console.log("Chat seed complete."))
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}