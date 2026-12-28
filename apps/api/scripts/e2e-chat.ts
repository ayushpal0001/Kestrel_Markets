import { PrismaClient } from "@prisma/client";

const API = "http://127.0.0.1:4000/api";
const prisma = new PrismaClient();

type Options = { headers?: Record<string, string>; ip?: string };

type Client = ((method: string, path: string, body?: unknown, options?: Options) => Promise<{ status: number; data: any }>) & {
  csrf(): string;
};

const E2E_IP = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;

function makeClient(): Client {
  let cookie = "";
  let csrf = "";

  const req: Client = async (method, path, body, options) => {
    const res = await fetch(API + path, {
      method,
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": options?.ip ?? E2E_IP,
        ...(cookie ? { cookie } : {}),
        ...(csrf ? { "x-csrf-token": csrf } : {}),
        ...(options?.headers ?? {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const pair = raw.split(";")[0];
      const [name] = pair.split("=");
      if (name === "kestrel_csrf") csrf = decodeURIComponent(pair.slice("kestrel_csrf=".length));
      else {
        cookie = cookie.split("; ").filter((part) => !part.startsWith(`${name}=`)).join("; ");
        cookie = cookie ? `${cookie}; ${pair}` : pair;
      }
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data };
  };

  req.csrf = () => csrf;
  return req;
}

const results: boolean[] = [];
function check(cond: unknown, msg: string) {
  const ok = Boolean(cond);
  results.push(ok);
  console.log(`${ok ? "ok" : "FAIL"}: ${msg}`);
  if (!ok) process.exitCode = 1;
}

async function register(client: Client, label: string) {
  const res = await client("POST", "/auth/register", {
    name: `${label} Chat`,
    email: `${label}-chat-${Date.now()}@example.com`,
    password: "Chat-E2E-123!",
    country: "IN",
    dateOfBirth: "1995-01-01",
    acceptTerms: true,
    age18: true,
  });
  check(res.status === 201, `${label} registers (status ${res.status})`);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.data)}`);
  return client;
}

async function main() {
  const stamp = Date.now();
  const alice = makeClient();
  await register(alice, `alice-${stamp}`);
  const bob = makeClient();
  await register(bob, `bob-${stamp}`);

  // Unauthenticated access is rejected.
  const anonymous = makeClient();
  const anonRooms = await anonymous("GET", "/chat/rooms");
  check(anonRooms.status === 401, "GET /chat/rooms requires auth (401)");

  const rooms = await alice("GET", "/chat/rooms");
  check(rooms.status === 200, "GET /chat/rooms returns 200");
  const roomList = rooms.data?.rooms ?? [];
  check(roomList.length === 4, "four demo rooms are listed");
  check(roomList.every((room: any) => room.unread === room.messageCount), "a new user sees every room as unread");
  const general = roomList.find((room: any) => room.slug === "general");
  check(Boolean(general), "the General room exists");
  check((general?.messageCount ?? 0) >= 2, "General has seeded welcome messages");
  check(general?.lastMessage?.sender.initials.length === 2, "room preview includes sender initials");

  const initial = await alice("GET", "/chat/rooms/general/messages?limit=50");
  check(initial.status === 200, "GET /chat/rooms/:slug/messages returns 200");
  check(initial.data.messages.length === Math.min(50, general.messageCount), "General loads the first page");
  check(initial.data.messages.every((message: any, index: number, all: any[]) => index === 0 || all[index - 1].seq < message.seq), "messages are oldest-first");
  check(initial.data.messages.every((message: any) => message.sender.initials.length === 2), "messages include sender initials");
  check(initial.data.hasMore === general.messageCount > 50, "first page reports whether more history exists");
  check(general.lastMessage?.id === initial.data.messages.at(-1)?.id, "room preview matches the newest history message");
  const bodies = initial.data.messages.map((message: any) => message.body as string);
  check(bodies.some((body: string) => body.includes("virtual")), "seeded welcome message is present");
  check(bodies.some((body: string) => body.includes("Real-money deposits")), "seeded demo caveat is present");

  // Sending trims surrounding whitespace and returns the stored message.
  const beforeSeq = general.lastMessage?.seq ?? 0;
  const sent = await alice("POST", "/chat/rooms/general/messages", { body: "  hello from e2e  " });
  check(sent.status === 201, "POST /chat/rooms/:slug/messages returns 201");
  check(sent.data?.body === "hello from e2e", "message body is trimmed");
  check(sent.data?.mine === true, "own message is flagged mine");
  check(sent.data?.seq === beforeSeq + 1, "new message gets the next room sequence");

  const afterSend = await alice("GET", "/chat/rooms/general/messages?limit=50");
  check(afterSend.data.messages.some((message: any) => message.id === sent.data.id), "message appears in the room history");
  check(afterSend.data.messages.at(-1)?.id === sent.data.id, "new message is the latest history entry");

  // A second user sees the message and the unread count, then clearing it works.
  const bobRooms = await bob("GET", "/chat/rooms");
  const bobGeneral = bobRooms.data.rooms.find((room: any) => room.slug === "general");
  check(bobGeneral?.unread === bobGeneral?.messageCount, "a new user sees every message as unread");
  check(bobGeneral?.lastMessage?.id === sent.data.id, "recipient preview shows the new message");

  const bobMessages = await bob("GET", "/chat/rooms/general/messages?limit=50");
  check(bobMessages.data.messages.length === Math.min(50, bobGeneral.messageCount), "recipient can read the room history");
  check(bobMessages.data.messages.some((message: any) => message.id === sent.data.id), "recipient sees the new message");

  const bobRead = await bob("POST", "/chat/rooms/general/read", {});
  check([200, 201].includes(bobRead.status) && bobRead.data.unread === 0, `marking read clears the unread count (${bobRead.status} ${JSON.stringify(bobRead.data)})`);
  const bobRoomsAfter = await bob("GET", "/chat/rooms");
  const bobGeneralAfter = bobRoomsAfter.data.rooms.find((room: any) => room.slug === "general");
  check(bobGeneralAfter?.unread === 0, "unread stays cleared after a room refresh");

  // Validation.
  const blank = await alice("POST", "/chat/rooms/general/messages", { body: "   " });
  check(blank.status === 400, "blank message is rejected with 400");
  const tooLong = await alice("POST", "/chat/rooms/general/messages", { body: "x".repeat(1001) });
  check(tooLong.status === 400, "over-long message is rejected with 400");
  const missingRoom = await alice("POST", "/chat/rooms/no-such-room/messages", { body: "hello" });
  check(missingRoom.status === 404, "unknown room returns 404");
  const badCursor = await alice("GET", "/chat/rooms/general/messages?before=does-not-exist");
  check(badCursor.status === 400, "invalid pagination cursor returns 400");

  // Pagination: twelve new messages in Trading, paged backwards five at a time.
  const sentIds: string[] = [];
  for (let index = 0; index < 12; index += 1) {
    const res = await alice("POST", "/chat/rooms/trading/messages", { body: `pagination ${index}` });
    check(res.status === 201, `Trading pagination seed ${index} is accepted`);
    sentIds.push(res.data.id);
  }
  const collected: string[] = [];
  let cursor: string | undefined;
  let pages = 0;
  for (;;) {
    const query = cursor ? `&before=${encodeURIComponent(cursor)}` : "";
    const page = await alice("GET", `/chat/rooms/trading/messages?limit=5${query}`);
    check(page.status === 200, `Trading pagination page ${pages + 1} returns 200`);
    check(page.data.messages.length <= 5, `Trading pagination page ${pages + 1} respects the limit`);
    collected.push(...page.data.messages.map((message: any) => message.id));
    if (!page.data.hasMore) break;
    // Messages are oldest-first within a page, so the oldest entry is the cursor.
    cursor = page.data.messages[0].id;
    pages += 1;
    check(pages < 20, "pagination terminates");
  }
  check(collected.length === new Set(collected).size, "pagination returns no duplicate messages");
  for (const id of sentIds) check(collected.includes(id), `sent message ${id.slice(0, 8)} is present in the history`);
  const full = await alice("GET", "/chat/rooms/trading/messages?limit=100");
  check(full.status === 200 && new Set(collected).size === full.data.messages.length, "pagination covers the full room history");

  // Rate limit on sends, isolated with a spoofed source address.
  const spoof = `203.0.113.${Math.floor(Math.random() * 250)}`;
  let throttled = false;
  let statuses: number[] = [];
  for (let index = 0; index < 34; index += 1) {
    const res = await alice("POST", "/chat/rooms/sports/messages", { body: `burst ${index}` }, { ip: spoof });
    statuses.push(res.status);
    if (res.status === 429) {
      throttled = true;
      break;
    }
  }
  check(throttled, "send throttle returns 429 after the limit");
  console.log(`     burst statuses: ${statuses.slice(0, 3).join(", ")} ... ${statuses.at(-1)}`);

  console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
  await prisma.$disconnect();
  if (results.some((ok) => !ok)) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});