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
  const password = "Correct-Horse-123!";
  const base = { country: "IN", dateOfBirth: "1990-01-01", acceptTerms: true, age18: true };

  // Referrer signs up without a code.
  const referrerEmail = `referral-e2e-${stamp}@example.com`;
  const ref = await req("POST", "/auth/register", {
    email: referrerEmail,
    password,
    name: "Referral E2E Referrer",
    ...base,
  });
  check(ref.status === 201, "referrer registers");
  const code = ref.data?.referral?.code as string | undefined;
  check(/^[A-Z0-9]{8}$/.test(code ?? ""), `referrer gets a code (${code})`);

  const dash = await req("GET", "/referral/me");
  check(dash.status === 200 && dash.data?.code === code, "dashboard returns the code");

  const valid = await req("GET", `/referral/validate/${code}`);
  check(valid.status === 200 && valid.data?.valid === true, "public code lookup is valid");

  // Referee signs up with the code.
  const refereeEmail = `referral-e2e-${stamp}-b@example.com`;
  const ref2 = await req("POST", "/auth/register", {
    email: refereeEmail,
    password,
    name: "Referral E2E Referee",
    ...base,
    referralCode: code,
  });
  check(ref2.status === 201, "referee registers");
  check(ref2.data?.referral?.status === "PENDING", "referee starts with a PENDING reward");

  // Switch back to the referrer: registering the referee replaced the session cookie.
  await req("POST", "/auth/login", { email: referrerEmail, password });
  const pendingDash = await req("GET", "/referral/me");
  check(pendingDash.data?.pendingCount === 1, "referrer sees one pending referral");

  // Referee places and settles a trade (loss or win both credit the reward).
  // Switch to the referee to place the trade that triggers the reward.
  await req("POST", "/auth/login", { email: refereeEmail, password });
  const assets = await req("GET", "/assets?limit=5");
  const asset = (assets.data as any[]).find((a) => a.status === "ENABLED");
  check(Boolean(asset), "an enabled asset exists");
  const trade = await req("POST", "/trades", {
    assetId: asset.id,
    direction: "UP",
    stake: 100,
    expirySeconds: 12,
    idempotencyKey: `ref-e2e-${stamp}`,
  });
  check(trade.status === 201 || trade.status === 200, "referee places a trade");

  let settled: any = null;
  for (let i = 0; i < 40; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    const mine = await req("GET", "/trades?limit=10");
    settled = (mine.data as any[]).find((t) => t.id === trade.data?.id && t.status === "SETTLED");
    if (settled) break;
  }
  check(Boolean(settled), "referee trade settles");
  if (settled) console.log(`   ${settled.direction} ${settled.stake} -> ${settled.outcome} (payout ${settled.payout ?? settled.profit})`);

  // Switch back to the referrer to inspect the credited reward.
  await req("POST", "/auth/login", { email: referrerEmail, password });
  const after = await req("GET", "/referral/me");
  check(after.data?.pendingCount === 0, "reward leaves PENDING");
  check(after.data?.creditedCount === 1, "one reward is CREDITED");
  check(Math.abs((after.data?.totalCredited ?? 0) - 5) < 0.001, "total credited is 5 USD");

  const me = await req("GET", "/users/me");
  const wallet = (me.data as any).wallets.find((w: any) => w.accountType === "DEMO");
  const ledger = await req("GET", "/users/me/ledger?limit=10");
  const entry = (ledger.data as any[]).find((e) => e.refType === "REFERRAL_REWARD" || e.type === "REFERRAL_REWARD");
  check(Boolean(wallet), "referrer demo wallet exists");
  check(Math.abs(Number(wallet?.balance) - 10005) < 0.01, `wallet is 10,005.00 (got ${wallet?.balance})`);
  check(Boolean(entry), "REFERRAL_REWARD journal exists");
  if (entry) {
    check(Math.abs(Number(entry.amount) - 5) < 0.01, `reward journal is +5.00 (got ${entry.amount})`);
    check(Number(entry.balanceAfter) === Number(wallet.balance), "journal balanceAfter equals the wallet");
  }

  // Repeat reads must not double-credit.
  const again = await req("GET", "/referral/me");
  check(again.data?.creditedCount === 1 && again.data?.totalCredited === 5, "repeat dashboard read is stable");
  const wallet2 = (await req("GET", "/users/me")).data.wallets.find((w: any) => w.accountType === "DEMO");
  check(Number(wallet2.balance) === Number(wallet.balance), "wallet unchanged on repeat read");

  // Invalid codes still create the account, flagged INVALID.
  const bad = await req("POST", "/auth/register", {
    email: `referral-e2e-${stamp}-c@example.com`,
    password,
    name: "Referral E2E Invalid",
    ...base,
    referralCode: "NOPE9999",
  });
  check(bad.status === 201 && bad.data?.referral?.status === "INVALID", "invalid code yields INVALID, account created");

  // A second referee gets their own pending reward.
  await req("POST", "/auth/login", { email: referrerEmail, password });
  const ref3 = await req("POST", "/auth/register", {
    email: `referral-e2e-${stamp}-e@example.com`,
    password,
    name: "Referral E2E Referee Two",
    ...base,
    referralCode: code,
  });
  check(ref3.status === 201 && ref3.data?.referral?.status === "PENDING", "second referee is linked PENDING");
  // Re-login as the referrer: the registrations above replaced the session cookie.
  await req("POST", "/auth/login", { email: referrerEmail, password });
  const dash2 = await req("GET", "/referral/me");
  check(dash2.data?.pendingCount === 1 && dash2.data?.creditedCount === 1, "referrer sees the new referee pending plus the first credited");

  console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});