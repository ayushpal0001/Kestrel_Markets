import { PrismaClient } from "@prisma/client";

const API = "http://127.0.0.1:4000/api";

let cookie = "";
let csrf = "";

async function req(method, path, body) {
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
    if (cookie.includes(name + "=")) cookie = cookie.split("; ").filter((p) => !p.startsWith(name + "=")).join("; ");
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

function money(v) {
  return `$${Number(v).toFixed(2)}`;
}

const main = async () => {
  const email = `e2e-ledger-${Date.now()}@example.com`;
  const password = "Correct-Horse-123!";
  const reg = await req("POST", "/auth/register", { email, password, name: "E2E Ledger", country: "IN", dateOfBirth: "1990-01-01", acceptTerms: true, age18: true });
  console.log("register:", reg.status, reg.data?.user?.email ?? reg.data);
  if (reg.status >= 400) process.exit(1);

  const login = await req("POST", "/auth/login", { email, password });
  console.log("login:", login.status, Boolean(login.data?.user?.id ?? login.data?.token));
  if (login.status >= 400) process.exit(1);

  const refill = await fetch(API + "/users/demo/refill", {
    method: "POST",
    headers: { cookie, "x-csrf-token": csrf, "content-type": "application/json", "idempotency-key": `e2e-refill-${Date.now()}` },
  });
  console.log("refill:", refill.status, (await refill.json()).balance);

  const me = await req("GET", "/users/me");
  const wallet = me.data?.wallets?.find((w) => w.accountType === "DEMO");
  console.log("wallet before:", wallet?.balance, "ledger before:", (await req("GET", "/users/me/ledger?limit=5")).data?.length);

  const markets = await req("GET", "/markets?status=ALL");
  let market = markets.data?.find((m) => m.status === "OPEN");
  if (!market) {
    const prisma = new PrismaClient();
    market = await prisma.market.create({
      data: {
        slug: `e2e-ledger-${Date.now()}`,
        title: "E2E Ledger Market",
        description: "Temporary market for ledger E2E",
        category: "CRYPTO",
        endTime: new Date(Date.now() + 60 * 60 * 1000),
        outcomes: { create: [{ label: "YES", ordinal: 0 }, { label: "NO", ordinal: 1 }] },
      },
      include: { outcomes: true },
    });
    await prisma.$disconnect();
    console.log("created test market:", market.slug);
  }
  if (!market) throw new Error("no open market");
  const outcome = market.outcomes?.[0] ?? market.outcomes;
  console.log("market:", market.slug, "outcomes:", Array.isArray(outcome) ? outcome.length : outcome?.id);

  const outcomeId = Array.isArray(outcome) ? outcome[0].id : outcome.id;
  const beforeWallet = (await req("GET", "/users/me")).data.wallets.find((w) => w.accountType === "DEMO").balance;

  // Limit buy, partial fill expected against the book.
  const order = await req("POST", `/markets/${market.slug}/orders`, {
    outcomeId,
    side: "BUY",
    type: "LIMIT",
    amount: 10,
    price: 50,
    idempotencyKey: `e2e-buy-${Date.now()}`,
  });
  console.log("buy:", order.status, "balance after:", order.data?.balance ?? order.data?.wallet?.balance);
  if (order.status >= 400) console.log(JSON.stringify(order.data).slice(0, 500));

  // Casino round.
  const casinoKey = `e2e-dice-${Date.now()}`;
  const casino = await req("POST", "/casino/rounds", {
    game: "DICE",
    bet: 2,
    params: { mode: "UNDER", target: 50 },
    clientSeed: "e2e-ledger",
    idempotencyKey: casinoKey,
  });
  console.log("casino:", casino.status, "won:", casino.data?.won, "payout:", casino.data?.payoutCents, "balance:", casino.data?.wallet?.balance ?? casino.data?.balance);

  // Idempotent repeat must not double-debit.
  const repeat = await req("POST", "/casino/rounds", {
    game: "DICE",
    bet: 2,
    params: { mode: "UNDER", target: 50 },
    clientSeed: "e2e-ledger",
    idempotencyKey: casinoKey,
  });
  console.log("casino repeat:", repeat.status, "same id:", repeat.data?.id === casino.data?.id);

  const ledger = await req("GET", "/users/me/ledger?limit=10");
  const walletLedger = await req("GET", "/users/me/wallet-ledger?limit=10");
  console.log("\nledger entries:", ledger.data?.length, "wallet ledger entries:", walletLedger.data?.length);
  for (const e of [...(ledger.data ?? [])].slice(0, 8)) {
    console.log(`  ${e.type.padEnd(16)} ${String(e.amount).padStart(10)}  bal ${e.balanceAfter}  ${e.refType ?? ""}:${e.refId ?? ""}`);
  }

  const finalWallet = (await req("GET", "/users/me")).data.wallets.find((w) => w.accountType === "DEMO");
  console.log("\nfinal wallet:", finalWallet.balance);
  const last = ledger.data?.[0];
  console.log("latest ledger balanceAfter:", last?.balanceAfter, "matches wallet:", last ? Number(last.balanceAfter) === Number(finalWallet.balance) : "n/a");

  // Rest a limit buy far from the touch, then cancel it to test refund journaling.
  const rest = await req("POST", `/markets/${market.slug}/orders`, {
    outcomeId,
    side: "BUY",
    type: "LIMIT",
    amount: 5,
    price: 5,
    idempotencyKey: `e2e-rest-${Date.now()}`,
  });
  console.log("\nrest:", rest.status, "status:", rest.data?.status, "remaining:", rest.data?.remainingAmount);
  if (rest.status === 201 && rest.data?.id) {
    const cancel = await req("DELETE", `/orders/${rest.data.id}`);
    console.log("cancel ->", cancel.status, "remaining:", cancel.data?.remainingAmount);
    const afterCancel = (await req("GET", "/users/me/ledger?limit=3")).data;
    console.log("latest entries:", afterCancel?.map((e) => `${e.type} ${e.amount} @ ${e.balanceAfter}`).join(" | "));
  } else {
    console.log("could not rest order", JSON.stringify(rest.data).slice(0, 300));
  }
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});