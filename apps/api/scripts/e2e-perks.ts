import { PrismaClient } from "@prisma/client";

const API = "http://127.0.0.1:4000/api";
const prisma = new PrismaClient();

type Client = ((method: string, path: string, body?: unknown, options?: { adminToken?: string }) => Promise<{ status: number; data: any }>) & {
  setAdminToken(token: string): void;
};

function makeClient(): Client {
  let cookie = "";
  let csrf = "";
  let adminToken = "";

  const req: Client = async (method, path, body, options) => {
    const res = await fetch(API + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
        ...(csrf ? { "x-csrf-token": csrf } : {}),
        ...(options?.adminToken ? { authorization: `Bearer ${options.adminToken}` } : adminToken ? { authorization: `Bearer ${adminToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const pair = raw.split(";")[0];
      const [name] = pair.split("=");
      if (name === "kestrel_csrf") {
        csrf = decodeURIComponent(pair.slice("kestrel_csrf=".length));
      } else {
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

  req.setAdminToken = (token) => {
    adminToken = token;
  };
  return req;
}

const results: boolean[] = [];
function check(cond: unknown, msg: string) {
  const ok = Boolean(cond);
  results.push(ok);
  console.log(`${ok ? "ok" : "FAIL"}: ${msg}`);
  if (!ok) process.exitCode = 1;
}

const money = (value: number) => value.toFixed(2);
const startOfDay = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

async function demoBalance(client: Client) {
  const res = await client("GET", "/users/me");
  const wallet = (res.data?.wallets ?? []).find((w: any) => w.accountType === "DEMO");
  return wallet ? Number(wallet.balance.toString()) : NaN;
}

async function netRevenueMicros(userId: string): Promise<bigint> {
  const start = startOfDay();
  const end = new Date(start.getTime() + 86_400_000);
  const [trades, casino, sports] = await Promise.all([
    prisma.trade.aggregate({
      where: { userId, status: "SETTLED", settledAt: { gte: start, lt: end } },
      _sum: { stake: true, payout: true },
    }),
    prisma.casinoRound.aggregate({
      where: { userId, status: "SETTLED", settledAt: { gte: start, lt: end } },
      _sum: { betCents: true, payoutCents: true },
    }),
    prisma.sportsBet.aggregate({
      where: { userId, status: "SETTLED", settledAt: { gte: start, lt: end } },
      _sum: { stake: true, payout: true },
    }),
  ]);
  const tradeNet = (Number(trades._sum.stake ?? 0) - Number(trades._sum.payout ?? 0)) * 1_000_000;
  const casinoNet = (Number(casino._sum.betCents ?? 0) - Number(casino._sum.payoutCents ?? 0)) * 10_000;
  const sportsNet = (Number(sports._sum.stake ?? 0) - Number(sports._sum.payout ?? 0)) * 1_000_000;
  const total = BigInt(Math.round(tradeNet + casinoNet + sportsNet));
  return total > 0n ? total : 0n;
}

function commissionFor(netMicros: bigint): number {
  if (netMicros <= 0n) return 0;
  const raw = Number(netMicros) * 0.2;
  return Math.min(100, Math.max(0.05, raw));
}

async function dice(client: Client, bet: number, key: string) {
  const res = await client("POST", "/casino/rounds", {
    game: "DICE",
    bet,
    params: { mode: "UNDER", target: 30 },
    clientSeed: "perks-e2e",
    idempotencyKey: key,
  });
  check(res.status === 201, `DICE round ${key} is accepted (status ${res.status})`);
  return res.data;
}

async function main() {
  const stamp = Date.now();
  const password = "Perks-E2E-123!";
  const base = { country: "IN", dateOfBirth: "1995-01-01", acceptTerms: true, age18: true };

  const referrer = makeClient();
  const referee = makeClient();
  const admin = makeClient();

  const registeredReferrer = await referrer("POST", "/auth/register", {
    email: `perks-ref-${stamp}@example.com`,
    password,
    name: "Perks Referrer",
    ...base,
  });
  check(registeredReferrer.status === 201, "referrer registers");
  const referrerCode = registeredReferrer.data?.referral?.code;
  check(Boolean(referrerCode), "referrer has a referral code");

  const registeredReferee = await referee("POST", "/auth/register", {
    email: `perks-ref-ee-${stamp}@example.com`,
    password,
    name: "Perks Referee",
    ...base,
    referralCode: referrerCode,
  });
  check(registeredReferee.status === 201, "referee registers with the referral code");
  check(registeredReferee.data?.referral?.status === "PENDING", "referee referral reward is pending");

  const me = await referee("GET", "/users/me");
  const refereeId = me.data.id as string;
  check(Boolean(refereeId), "referee id is available");

  const promoList = await makeClient()("GET", "/promo");
  check(promoList.status === 200, "promo list is public");
  check(promoList.data.some((p: any) => p.code === "WELCOME100"), "wallet-credit promo is listed");
  check(!promoList.data.some((p: any) => p.code === "EXPIRED20"), "expired promo is hidden");

  const balanceBeforePromo = await demoBalance(referee);
  const redeem = await referee("POST", "/promo/redeem", { code: "welcome100" });
  check([200, 201].includes(redeem.status), "promo redeems case-insensitively");
  check(redeem.data?.alreadyRedeemed === false && redeem.data?.amount === "100.00", "promo pays $100.00");
  check(Math.abs((await demoBalance(referee)) - (balanceBeforePromo + 100)) < 0.001, "promo credit reaches the wallet");

  const redeemAgain = await referee("POST", "/promo/redeem", { code: "WELCOME100" });
  check(redeemAgain.status === 201 && redeemAgain.data?.alreadyRedeemed === true, "second redeem is idempotent");
  check(Math.abs((await demoBalance(referee)) - (balanceBeforePromo + 100)) < 0.001, "second redeem does not double-credit");

  check((await referee("POST", "/promo/redeem", { code: "EXPIRED20" })).status === 400, "expired promo is rejected");
  check((await referee("POST", "/promo/redeem", { code: "WELCOME10" })).status === 400, "deposit promo is rejected while deposits are disabled");
  check((await referee("POST", "/promo/redeem", { code: "NOPE123" })).status === 404, "unknown promo is a 404");

  const racePromoCode = `CONC${stamp}`.slice(0, 32);
  await prisma.promoCode.create({
    data: { code: racePromoCode, type: "WALLET_CREDIT", value: "12.34", maxUses: 5, active: true },
  });
  const balanceBeforePromoRace = await demoBalance(referee);
  const [promoRace1, promoRace2] = await Promise.all([
    referee("POST", "/promo/redeem", { code: racePromoCode }),
    referee("POST", "/promo/redeem", { code: racePromoCode }),
  ]);
  check([200, 201].includes(promoRace1.status) && [200, 201].includes(promoRace2.status), "concurrent promo redemptions are accepted");
  check(promoRace1.data?.alreadyRedeemed !== promoRace2.data?.alreadyRedeemed, "concurrent promo: exactly one redemption wins");
  check(Math.abs((await demoBalance(referee)) - (balanceBeforePromoRace + 12.34)) < 0.001, "concurrent promo credits exactly once");
  const racePromo = await prisma.promoCode.findUnique({ where: { code: racePromoCode } });
  check(racePromo?.usedCount === 1, "concurrent promo increments usage once");

  const round1 = await dice(referee, 10, `perks-dice-${stamp}-1`);
  check(round1?.won !== undefined, "first DICE round settles");

  const round2 = await dice(referee, 10, `perks-dice-${stamp}-2`);
  check(round2?.won !== undefined, "second DICE round settles");

  const loyalty1 = await referee("GET", "/loyalty/me");
  check(loyalty1.status === 200, "loyalty snapshot is available");
  check(loyalty1.data?.tier?.code === "BRONZE", "new user starts at Bronze");
  check(Math.abs(Number(loyalty1.data.today.accrualAmount) - Number((Number(loyalty1.data.today.turnover) * 0.001).toFixed(2))) < 0.0001, "Bronze accrual is 0.10% of turnover");
  const balanceBeforeRepeat = await demoBalance(referee);
  const loyalty2 = await referee("GET", "/loyalty/me");
  check(loyalty2.data.today.accrualAmount === loyalty1.data.today.accrualAmount, "rakeback accrual is idempotent");
  check(Math.abs((await demoBalance(referee)) - balanceBeforeRepeat) < 0.001, "rakeback is not double-credited");

  const round3 = await dice(referee, 10, `perks-dice-${stamp}-3`);
  check(round3?.won !== undefined, "third DICE round settles");
  const loyalty3 = await referee("GET", "/loyalty/me");
  check(loyalty3.data.today.accrualAmount !== loyalty1.data.today.accrualAmount, "rakeback tops up after more turnover");
  check(
    Math.abs(Number(loyalty3.data.today.topUp) - (Number(loyalty3.data.today.accrualAmount) - Number(loyalty1.data.today.accrualAmount))) < 0.0001,
    `top-up equals the accrual delta (${loyalty3.data.today.topUp} vs ${Number(loyalty3.data.today.accrualAmount) - Number(loyalty1.data.today.accrualAmount)})`,
  );

  const balanceBeforeLoyaltyRace = await demoBalance(referee);
  const accrualBeforeLoyaltyRace = loyalty3.data.today.accrualAmount;
  const [loyaltyRace1, loyaltyRace2] = await Promise.all([
    referee("GET", "/loyalty/me"),
    referee("GET", "/loyalty/me"),
  ]);
  check(loyaltyRace1.status === 200 && loyaltyRace2.status === 200, "concurrent loyalty reads succeed");
  check(loyaltyRace1.data.today.accrualAmount === loyaltyRace2.data.today.accrualAmount, "concurrent loyalty reads agree on one accrual");
  check(
    Math.abs((await demoBalance(referee)) - (balanceBeforeLoyaltyRace + (Number(loyaltyRace1.data.today.accrualAmount) - Number(accrualBeforeLoyaltyRace)))) < 0.001,
    "concurrent loyalty reads do not double-credit",
  );

  // Deterministic losing fixture so the affiliate commission does not depend on RNG.
  await prisma.casinoRound.create({
    data: {
      userId: refereeId,
      game: "DICE",
      betCents: 100000,
      payoutCents: 0,
      multiplier: 0,
      won: false,
      result: { game: "DICE", fixture: true },
      clientSeed: "perks-fixture",
      nonce: 999,
      serverSeed: "perks-fixture-server",
      serverSeedHash: "perks-fixture-hash",
      idempotencyKey: `perks-fixture-${stamp}`,
      settledAt: new Date(),
    },
  });

  const asset = await prisma.asset.findFirst({ where: { status: "ENABLED" }, orderBy: { createdAt: "asc" } });
  check(Boolean(asset), "an enabled asset exists for the open-position test");
  if (asset) {
    const openTrade = await referee("POST", "/trades", {
      assetId: asset.id,
      direction: "UP",
      stake: 100,
      expirySeconds: 600,
      idempotencyKey: `perks-open-${stamp}`,
    });
    check(openTrade.status === 201, "open trade is placed and excluded from the daily commission base");
  }

  const netForCommission = await netRevenueMicros(refereeId);
  const expectedCommission = commissionFor(netForCommission);

  const affiliate1 = await referrer("GET", "/affiliate/me");
  check(affiliate1.status === 200, "affiliate snapshot is available");
  const commission = affiliate1.data.items.find((item: any) => item.refereeId === refereeId);
  check(Boolean(commission), "commission exists for the referee");
  check(
    commission && commission.amount === money(expectedCommission),
    `commission is 20% of net revenue (expected ${money(expectedCommission)}, got ${commission?.amount})`,
  );
  check(affiliate1.data.pending === money(expectedCommission), "pending commission total matches");

  const login = await admin("POST", "/admin/auth/login", { email: "admin@kestrel.dev", password: "Admin123!456" });
  check([200, 201].includes(login.status), "admin can sign in");
  admin.setAdminToken(login.data.token);

  const balanceBeforePay = await demoBalance(referrer);
  const pay = await admin("POST", "/admin/affiliate/pay", {}, { adminToken: login.data.token });
  check(
    [200, 201].includes(pay.status) && pay.data.paidCount >= 1,
    `admin pays pending commissions (got ${pay.status} ${JSON.stringify(pay.data)})`,
  );
  check(Math.abs((await demoBalance(referrer)) - (balanceBeforePay + expectedCommission)) < 0.001, "commission reaches the affiliate wallet");
  const payAgain = await admin("POST", "/admin/affiliate/pay", {}, { adminToken: login.data.token });
  check(payAgain.data.paidCount === 0, "second payout is idempotent");
  check(Math.abs((await demoBalance(referrer)) - (balanceBeforePay + expectedCommission)) < 0.001, "second payout does not double-credit");

  const affiliate2 = await referrer("GET", "/affiliate/me");
  check(affiliate2.data.pending === "0.00" && Number(affiliate2.data.paid) > 0, "commission moves from pending to paid");

  const forbidden = await referee("POST", "/admin/affiliate/pay", {});
  check(forbidden.status === 401 || forbidden.status === 403, "a normal user cannot call the admin payout");

  const suspendClient = makeClient();
  const suspendReg = await suspendClient("POST", "/auth/register", {
    email: `perks-suspend-${stamp}@example.com`,
    password,
    name: "Suspend Test",
    ...base,
  });
  check(suspendReg.status === 201, "suspension test user registers");
  const suspendId = suspendReg.data?.user?.id as string;
  await prisma.user.update({ where: { id: suspendId }, data: { status: "SUSPENDED" } });
  const blocked = await suspendClient("GET", "/loyalty/me");
  check(blocked.status === 401, "suspended account's session is rejected");
  await prisma.user.update({ where: { id: suspendId }, data: { status: "ACTIVE" } });

  const resetClient = makeClient();
  const resetReg = await resetClient("POST", "/auth/register", {
    email: `perks-reset-${stamp}@example.com`,
    password,
    name: "Reset Test",
    ...base,
  });
  const resetEmail = resetReg.data?.user?.email as string;
  check(Boolean(resetEmail), "reset test user registers");
  const forgot = await resetClient("POST", "/auth/forgot-password", { email: resetEmail });
  const resetToken = String(forgot.data?.devUrl ?? "").match(/[?&]token=([^&]+)/)?.[1];
  check(Boolean(resetToken), "dev reset link is available locally");
  if (resetToken) {
    const pwA = "ResetOne-123!";
    const pwB = "ResetTwo-123!";
    const [resetA, resetB] = await Promise.all([
      resetClient("POST", "/auth/reset-password", { token: resetToken, password: pwA }),
      resetClient("POST", "/auth/reset-password", { token: resetToken, password: pwB }),
    ]);
    const resetWonA = [200, 201].includes(resetA.status);
    check(
      [resetA.status, resetB.status].filter((s) => s === 400).length === 1 &&
        [resetA.status, resetB.status].filter((s) => [200, 201].includes(s)).length === 1,
      `reset token is single-use under concurrency (got ${resetA.status}/${resetB.status})`,
    );
    const winnerPassword = resetWonA ? pwA : pwB;
    const loserPassword = resetWonA ? pwB : pwA;
    const winnerLogin = await resetClient("POST", "/auth/login", { email: resetEmail, password: winnerPassword });
    const loserLogin = await resetClient("POST", "/auth/login", { email: resetEmail, password: loserPassword });
    check([200, 201].includes(winnerLogin.status) && loserLogin.status === 401, "only the winning reset password works");
  }

  let loginThrottled = false;
  const spoofIp = `203.0.113.${stamp % 250}`;
  const statusWithIp = async (path: string, body: unknown, ip: string) => {
    const res = await fetch(API + path, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    });
    return res.status;
  };
  for (let i = 0; i < 34; i += 1) {
    if ((await statusWithIp("/auth/login", { email: `nobody-${stamp}@example.com`, password: "WrongPass-123!" }, spoofIp)) === 429) { loginThrottled = true; break; }
  }
  check(loginThrottled, "login rate limiting returns 429");

  let adminThrottled = false;
  for (let i = 0; i < 14; i += 1) {
    if ((await statusWithIp("/admin/auth/login", { email: "admin@kestrel.dev", password: "WrongPass-123!" }, spoofIp)) === 429) { adminThrottled = true; break; }
  }
  check(adminThrottled, "admin login rate limiting returns 429");

  console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
  await prisma.$disconnect();
  if (results.some((ok) => !ok)) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});