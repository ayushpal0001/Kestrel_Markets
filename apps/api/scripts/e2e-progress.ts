import { PrismaClient } from "@prisma/client";

const API = "http://127.0.0.1:4000/api";

let cookie = "";
let csrf = "";

async function req(method: string, path: string, body?: unknown) {
  const res = await fetch(API + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...(csrf ? { "x-csrf-token": csrf } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const c of setCookies) {
    if (c.startsWith("kestrel_csrf=")) csrf = decodeURIComponent(c.split(";")[0].split("=").slice(1).join("="));
    const pair = c.split(";")[0];
    const [name] = pair.split("=");
    cookie = cookie.split("; ").filter((p) => !p.startsWith(name + "=")).join("; ");
    cookie = cookie ? `${cookie}; ${pair}` : pair;
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const results: boolean[] = [];
function check(cond: unknown, msg: string) {
  const ok = Boolean(cond);
  results.push(ok);
  console.log(`${ok ? "ok" : "FAIL"}: ${msg}`);
  if (!ok) process.exitCode = 1;
}

const xpForLevel = (level: number) => 50 * level * (level - 1);
const xpForNext = (level: number) => 100 * level;
const levelFromXp = (xp: number) => {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForTrade(tradeId: string) {
  for (let i = 0; i < 30; i += 1) {
    const res = await req("GET", "/trades?limit=50");
    const trade = (res.data as any[]).find((item) => item.id === tradeId);
    if (trade?.status === "SETTLED") return trade;
    await sleep(1000);
  }
  throw new Error(`trade ${tradeId} did not settle`);
}

async function waitForCrash(roundId: string) {
  for (let i = 0; i < 60; i += 1) {
    const res = await req("GET", `/casino/crash/${roundId}`);
    if (res.data?.status === "SETTLED") return res.data;
    await sleep(1000);
  }
  throw new Error(`crash ${roundId} did not settle`);
}

async function waitForBet(betId: string) {
  for (let i = 0; i < 30; i += 1) {
    const res = await req("GET", "/sports/bets?status=settled");
    const bet = (res.data as any[]).find((item) => item.id === betId);
    if (bet && bet.status !== "OPEN") return bet;
    await sleep(1000);
  }
  throw new Error(`bet ${betId} did not settle`);
}

const main = async () => {
  const stamp = Date.now();
  const password = "Progress-E2E-123!";
  const base = { country: "IN", dateOfBirth: "1995-01-01", acceptTerms: true, age18: true };

  const registered = await req("POST", "/auth/register", {
    email: `progress-e2e-${stamp}@example.com`,
    password,
    name: "Progress E2E",
    ...base,
  });
  check(registered.status === 201, "user registers");

  let me = await req("GET", "/progress/me");
  check(me.status === 200, "progress endpoint is available");
  check(me.data.level === 1 && me.data.xp === 0, "new user starts at level 1 with 0 XP");
  check(me.data.streakDays === 0 && me.data.dailyGoals.every((goal: any) => !goal.claimed), "new user has no streak or claimed goals");

  // Check-in is idempotent and grants a small amount.
  const firstCheckIn = await req("POST", "/progress/check-in", {});
  check(firstCheckIn.status === 201, "check-in succeeds");
  check(firstCheckIn.data.xp === 5 && firstCheckIn.data.streakDays === 1, "first check-in awards 5 XP and a 1-day streak");
  const secondCheckIn = await req("POST", "/progress/check-in", {});
  check(secondCheckIn.data.xp === 5 && secondCheckIn.data.streakDays === 1, "second check-in does not double XP or the streak");

  // Two trades complete the first daily goal.
  const assets = await req("GET", "/assets");
  const asset = (assets.data as any[])[0];
  check(Boolean(asset), "asset list is available");
  const tradeKeys: string[] = [];
  const trades: any[] = [];
  for (const direction of ["UP", "DOWN"] as const) {
    const key = `progress-e2e-trade-${stamp}-${tradeKeys.length}`;
    tradeKeys.push(key);
    const placed = await req("POST", "/trades", {
      assetId: asset.id,
      direction,
      stake: 10,
      expirySeconds: 5,
      accountType: "DEMO",
      idempotencyKey: key,
    });
    check(placed.status === 201, `trade ${direction} places`);
    trades.push(await waitForTrade(placed.data.id));
  }
  const afterTrades = await req("GET", "/progress/me");
  check(afterTrades.data.totals.tradesSettled === 2, "two trades are recorded as settled");
  check(afterTrades.data.totals.tradesWon === trades.filter((trade) => trade.outcome === "WIN").length, "trade win count matches outcomes");
  check(afterTrades.data.dailyGoals.find((goal: any) => goal.id === "trade-day")?.claimed === true, "trade daily goal is claimed after two opens");
  check(afterTrades.data.level > 1, "XP moved the user to a higher level");
  check(afterTrades.data.level === levelFromXp(afterTrades.data.xp), "level matches the XP curve");
  check(afterTrades.data.xp >= xpForLevel(afterTrades.data.level) && afterTrades.data.xp < xpForLevel(afterTrades.data.level + 1), "XP is within the level range");

  // Replaying the same trade idempotency key must not award again.
  const replay = await req("POST", "/trades", {
    assetId: asset.id,
    direction: "UP",
    stake: 10,
    expirySeconds: 5,
    accountType: "DEMO",
    idempotencyKey: tradeKeys[0],
  });
  check(replay.status === 201 && replay.data.id === trades[0].id, "trade replay returns the original trade");
  const afterReplay = await req("GET", "/progress/me");
  check(afterReplay.data.totals.tradesSettled === 2 && afterReplay.data.xp === afterTrades.data.xp, "trade replay does not double XP or settlements");

  // Instant casino round.
  const dice = await req("POST", "/casino/rounds", {
    game: "DICE",
    bet: 10,
    params: { mode: "UNDER", target: 30 },
    idempotencyKey: `progress-e2e-dice-${stamp}`,
  });
  check(dice.status === 201 && dice.data.status === "SETTLED", "instant casino round settles");
  const diceReplay = await req("POST", "/casino/rounds", {
    game: "DICE",
    bet: 10,
    params: { mode: "UNDER", target: 30 },
    idempotencyKey: `progress-e2e-dice-${stamp}`,
  });
  check(diceReplay.data.id === dice.data.id, "instant casino replay returns the original round");
  const afterCasino = await req("GET", "/progress/me");
  check(afterCasino.data.totals.casinoRounds >= 1, "casino round is recorded");
  check(afterCasino.data.achievements.some((achievement: any) => achievement.id === "first-casino" && achievement.unlocked), "first-casino achievement unlocks");
  const afterCasinoReplay = await req("GET", "/progress/me");
  check(afterCasinoReplay.data.totals.casinoRounds === afterCasino.data.totals.casinoRounds && afterCasinoReplay.data.xp === afterCasino.data.xp, "instant casino replay does not double XP or rounds");

  // Live Crash round, settled by the auto target or bust.
  const crashKey = `progress-e2e-crash-${stamp}`;
  const crash = await req("POST", "/casino/crash", { bet: 10, autoCashout: 3.3, idempotencyKey: crashKey });
  check(crash.status === 201 && crash.data.status === "RUNNING", "crash round starts");
  const settledCrash = await waitForCrash(crash.data.id);
  check(settledCrash.status === "SETTLED", "crash round settles");
  const afterCrash = await req("GET", "/progress/me");
  check(afterCrash.data.totals.casinoRounds >= 2, "crash round is recorded as played");

  // Manual cash-out awards progress (wired but never observed at runtime before this check).
  const xpBeforeManual = afterCrash.data.xp;
  let manualCashout: any = null;
  for (let attempt = 0; attempt < 25 && !manualCashout; attempt += 1) {
    const live = await req("POST", "/casino/crash", {
      bet: 1,
      autoCashout: 100,
      idempotencyKey: `progress-e2e-manual-${stamp}-${attempt}`,
    });
    if (live.status !== 201) continue;
    for (let tick = 0; tick < 240; tick += 1) {
      const snap = await req("GET", `/casino/crash/${live.data.id}`);
      if (snap.data?.status === "SETTLED") break;
      if ((snap.data?.multiplier ?? 0) >= 3.3) {
        const co = await req("POST", `/casino/crash/${live.data.id}/cashout`);
        if (co.status === 200 || co.status === 201) manualCashout = co.data;
        break;
      }
      await sleep(50);
    }
  }
  check(Boolean(manualCashout), "a Crash round can be manually cashed out above the 3.30x hard-mode floor");
  const cashOutMultiplier = manualCashout?.cashOutMultiplier ?? manualCashout?.result?.cashOutMultiplier;
  check(Boolean(cashOutMultiplier) && Number(cashOutMultiplier) >= 3.3, "manual cash-out records the cash-out multiplier");
  const afterManual = await req("GET", "/progress/me");
  check(afterManual.data.totals.manualCashouts >= 1, "manual cash-out increments the progress counter");
  check(afterManual.data.xp > xpBeforeManual, "manual cash-out awards XP");

  // Sports: place a bet, finish the event, and let the sweeper settle it.
  const sports = await req("GET", "/sports");
  const event = (sports.data as any).events.find((item: any) => item.status === "SCHEDULED");
  check(Boolean(event), "a scheduled sports event is available");
  const market = event.markets[0];
  const selection = market.selections[0];
  const betKey = `progress-e2e-bet-${stamp}`;
  const bet = await req("POST", "/sports/bets", {
    stake: 10,
    selectionIds: [selection.id],
    idempotencyKey: betKey,
  });
  check(bet.status === 201, "sports bet is placed");
  const afterBetReplay = await req("GET", "/progress/me");
  check(afterBetReplay.data.totals.sportsBets === 1, "sports bet replay does not double the bet count");
  const betReplay = await req("POST", "/sports/bets", {
    stake: 10,
    selectionIds: [selection.id],
    idempotencyKey: betKey,
  });
  check(betReplay.data.id === bet.data.id, "sports bet replay returns the original bet");

  // Finish the event and wait for the settlement sweeper.
  const prisma = new PrismaClient();
  await prisma.sportsEvent.update({
    where: { id: event.id },
    data: { status: "FINISHED", homeScore: 0, awayScore: 2, finishedAt: new Date() },
  });
  await prisma.$disconnect();
  const settledBet = await waitForBet(bet.data.id);
  check(settledBet.status !== "OPEN", "sports bet settles");
  const afterSports = await req("GET", "/progress/me");
  check(afterSports.data.totals.sportsBets >= 1, "sports bet is recorded");
  check(afterSports.data.achievements.some((achievement: any) => achievement.id === "first-sports" && achievement.unlocked), "first-sports achievement unlocks");
  check(afterSports.data.achievements.some((achievement: any) => achievement.id === "all-products" && achievement.unlocked), "all-products achievement unlocks");

  const final = await req("GET", "/progress/me");
  check(final.data.dailyGoals.find((goal: any) => goal.id === "trade-day")?.claimed === true, "trade daily goal stays claimed");
  check(final.data.achievements.filter((achievement: any) => achievement.unlocked).length >= 4, "at least four achievements are unlocked");

  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  if (failed > 0) process.exitCode = 1;
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});