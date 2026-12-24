/**
 * E2E for the table provider seam: list tables, place a spin, replay the
 * idempotency key, check the wallet and ledger movement, per-table history and
 * the public live feed (masked player labels).
 */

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

const main = async () => {
  const stamp = Date.now();
  const password = "Tables-E2E-123!";

  const registered = await req("POST", "/auth/register", {
    email: `tables-e2e-${stamp}@example.com`,
    password,
    name: "Tables E2E",
    country: "IN",
    dateOfBirth: "1995-01-01",
    acceptTerms: true,
    age18: true,
  });
  check(registered.status === 201, "user registers");

  const walletBefore = await req("GET", "/users/me");
  const balanceBefore = Number(walletBefore.data.wallets.find((w: any) => w.accountType === "DEMO")?.balance ?? 0);

  const tables = await req("GET", "/casino/tables");
  check(tables.status === 200, "lists tables");
  check(Array.isArray(tables.data) && tables.data.length === 3, "three tables are listed");
  const table = tables.data.find((t: any) => t.slug === "kestrel-reels");
  check(Boolean(table), "the Kestrel Reels table exists");
  check(table.minBetCents === 100 && table.maxBetCents === 1_000_000, "table exposes bet bounds");

  const key = `tables-e2e-${stamp}`;
  const bet = await req("POST", `/casino/tables/${table.id}/bets`, { bet: 10, idempotencyKey: key });
  check(bet.status === 201, "places a table bet");
  check(bet.data.bet === 10 && bet.data.payout === Math.floor(10 * bet.data.multiplier), "payout is floor(stake x multiplier)");
  check(typeof bet.data.result.reels === "object" && bet.data.result.reels.length === 3, "round returns the reels");
  check(bet.data.idempotent === false, "first spin is not marked idempotent");

  const replay = await req("POST", `/casino/tables/${table.id}/bets`, { bet: 10, idempotencyKey: key });
  check((replay.status === 200 || replay.status === 201) && replay.data.id === bet.data.id && replay.data.idempotent === true, "idempotent replay returns the original round");
  check(replay.data.payout === bet.data.payout, "idempotent replay does not re-payout");

  const walletAfter = await req("GET", "/users/me");
  const balanceAfter = Number(walletAfter.data.wallets.find((w: any) => w.accountType === "DEMO")?.balance ?? 0);
  check(Math.abs(balanceAfter - (balanceBefore - 10 + bet.data.payout)) < 0.001, "wallet moves by payout minus stake");

  const belowMin = await req("POST", `/casino/tables/${table.id}/bets`, { bet: 0.5, idempotencyKey: `tables-e2e-${stamp}-min` });
  check(belowMin.status === 400, "below-table minimum is rejected");
  const aboveMax = await req("POST", `/casino/tables/${table.id}/bets`, { bet: 100000, idempotencyKey: `tables-e2e-${stamp}-max` });
  check(aboveMax.status === 400, "above-table maximum is rejected");
  const missing = await req("POST", "/casino/tables/not-a-table/bets", { bet: 10, idempotencyKey: `tables-e2e-${stamp}-missing` });
  check(missing.status === 404, "unknown table returns 404");

  const history = await req("GET", `/casino/tables/${table.id}/bets?limit=20`);
  check(history.status === 200 && history.data.some((r: any) => r.id === bet.data.id), "per-table history includes the spin");

  const feed = await req("GET", "/casino/feed?limit=20");
  check(feed.status === 200 && Array.isArray(feed.data), "live feed returns an array");
  const item = feed.data.find((f: any) => f.id === bet.data.id);
  check(Boolean(item), "the new spin appears in the live feed");
  check(/^P-[0-9A-F]{6}$/.test(item.player), "player labels are masked");
  check(item.bet === 10 && item.payout === bet.data.payout, "feed mirrors the round payout");
  check(item.tableSlug === "kestrel-reels", "feed exposes the table slug");

  const ledger = await req("GET", "/users/me/wallet-ledger?limit=20");
  const ledgerData: any = ledger.data;
  const entries = Array.isArray(ledgerData)
    ? ledgerData
    : Array.isArray(ledgerData?.entries)
      ? ledgerData.entries
      : Array.isArray(ledgerData?.items)
        ? ledgerData.items
        : [];
  check(entries.length > 0, "wallet ledger returns entries");
  const types = entries.map((e) => e.type ?? e.kind);
  check(types.includes("CASINO_STAKE") && types.includes("CASINO_WIN") || bet.data.payout === 0, "ledger records stake and win journals");

  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  if (failed > 0) process.exitCode = 1;
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});