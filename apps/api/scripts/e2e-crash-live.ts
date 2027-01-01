import { createHmac, randomUUID } from "node:crypto";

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

function crashPoint(serverSeed: string, clientSeed: string, nonce: number) {
  const hash = createHmac("sha256", serverSeed).update(`${clientSeed}:${nonce}`).digest("hex");
  const u = ((parseInt(hash.slice(0, 8), 16) >>> 0) + 1) / 0x1_0000_0000;
  return Math.min(10_000, Math.floor((0.99 / u) * 100) / 100);
}

function crashDurationMs(crashPoint: number) {
  return Math.min(45, Math.max(5, 5 + 4 * Math.log2(Math.max(crashPoint, 1.01)))) * 1000;
}

async function streamRound(id: string, timeoutMs: number) {
  const events: any[] = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API}/casino/crash/${id}/stream`, {
      credentials: "include",
      signal: controller.signal,
      headers: cookie ? { cookie } : {},
    });
    if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) >= 0) {
        const raw = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const line = raw.split("\n").find((l) => l.startsWith("data:"));
        if (!line) continue;
        events.push(JSON.parse(line.slice(5).trim()));
      }
    }
  } catch {
    // timeout/abort: keep what arrived
  } finally {
    clearTimeout(timer);
  }
  return events;
}

const main = async () => {
  const stamp = Date.now();
  const password = "Correct-Horse-123!";
  const email = `crash-e2e-${stamp}@example.com`;
  const registered = await req("POST", "/auth/register", {
    email,
    password,
    name: "Crash E2E",
    country: "IN",
    dateOfBirth: "1990-01-01",
    acceptTerms: true,
    age18: true,
  });
  check(registered.status === 201, "registers a user");

  const wallet = async () => {
    const me = await req("GET", "/users/me");
    return (me.data as any).wallets.find((w: any) => w.accountType === "DEMO").balance as number;
  };

  const ledger = async () => (await req("GET", "/users/me/ledger?limit=100")).data as any[];

  // Harsh mode guard: a 1.01x cash-out is rejected.
  const guarded = await req("POST", "/casino/crash", {
    bet: 10,
    autoCashout: 1.01,
    idempotencyKey: `crash-guard-${stamp}`,
  });
  check(guarded.status === 400 && /hard mode/i.test(JSON.stringify(guarded.data)), "hard mode rejects a sub-3.30x cash-out");

  // Start a round. The start response must not reveal the seed or the crash point.
  const started = await req("POST", "/casino/crash", {
    bet: 10,
    autoCashout: 3.3,
    idempotencyKey: `crash-live-${stamp}`,
  });
  check(started.status === 200 || started.status === 201, `starts a live round (${started.status})`);
  const live = started.data;
  check(live?.status === "RUNNING", "round is RUNNING");
  check(live?.serverSeed === "", "server seed is hidden while running");
  check(live?.crashPoint === null, "crash point is hidden while running");
  check(!JSON.stringify(live?.result ?? {}).includes("crashPoint"), "running result does not leak the crash point");
  check(live?.autoCashout === 3.3, "round carries the auto cash-out target");
  const before = await wallet();
  check(Math.abs(Number(before) - 9990) < 0.01, `stake is debited (balance ${before})`);

  // A live read returns a tick and still hides the seed.
  await new Promise((r) => setTimeout(r, 1500));
  const polled = await req("GET", `/casino/crash/${live.id}`);
  check(polled.status === 200 && polled.data?.status === "RUNNING", "live round is readable");
  check(typeof polled.data?.multiplier === "number" && polled.data.multiplier >= 1, "live read returns a tick multiplier");
  check(polled.data?.serverSeed === "" && polled.data?.crashPoint === null, "live read hides the seed and crash point");

  // A reload must be able to rehydrate the running round without the seed.
  const current = await req("GET", "/casino/crash/current");
  check(current.status === 200 && current.data?.id === live.id && current.data?.status === "RUNNING", "current round returns the running round");
  check(current.data?.serverSeed === "" && current.data?.crashPoint === null, "rehydrated round still hides the seed and crash point");
  check(typeof current.data?.multiplier === "number" && current.data.multiplier >= 1, "rehydrated round returns a live multiplier");

  // Two independent streams on the same round must settle it once.
  const [a, b] = await Promise.all([streamRound(live.id, 45_000), streamRound(live.id, 45_000)]);
  const final = [...a, ...b].reverse().find((e) => e?.status === "SETTLED");
  check(Boolean(final), "two streams both observe a settled final");
  check(Boolean(final), "final is present");
  if (final) {
    check(final.serverSeed.length === 64, "server seed is revealed with the settled round");
    check(typeof final.crashPoint === "number" && final.crashPoint >= 1.01, "final includes the crash point");
    const expected = crashPoint(final.serverSeed, final.clientSeed, final.nonce);
    check(Math.abs(expected - final.crashPoint) < 0.001, `crash point recomputes from the seed (${expected} vs ${final.crashPoint})`);
    const expectedPayoutCents = Math.round(1000 * (final.won ? final.autoCashout : 0));
    check(Math.round(final.payout * 100) === expectedPayoutCents, `payout matches the auto cash-out (got ${final.payout})`);
    check(final.won === (final.crashPoint >= final.autoCashout), "win matches the crash point vs target");
  }

  const after = await wallet();
  const expectedBalance = final?.won ? Number(before) + Number(final?.payout ?? 0) : Number(before);
  check(Math.abs(Number(after) - expectedBalance) < 0.01, `wallet settles once (${after} vs ${expectedBalance})`);

  const entries = await ledger();
  const wins = entries.filter((e) => e.refType === "CASINO_ROUND" && e.refId === live.id && e.type === "CASINO_WIN");
  const stakes = entries.filter((e) => e.refType === "CASINO_ROUND" && e.refId === live.id && e.type === "CASINO_STAKE");
  check(stakes.length === 1, "one stake journal for the round");
  check(wins.length === (final?.won ? 1 : 0), `exactly one win journal (got ${wins.length})`);

  // Once settled, there is no active round to rehydrate.
  const gone = await req("GET", "/casino/crash/current");
  check(gone.status === 404, "current round clears once the round settles");

  // Idempotent start with the same key returns the same round and does not debit twice.
  const replay = await req("POST", "/casino/crash", {
    bet: 10,
    autoCashout: 3.3,
    idempotencyKey: `crash-live-${stamp}`,
  });
  check((replay.status === 200 || replay.status === 201) && replay.data?.id === live.id, "idempotent start returns the same round");
  check(Math.abs((await wallet()) - Number(after)) < 0.01, "idempotent start does not debit again");

  // A second round that busts exercises the loss path.
  const bust = await req("POST", "/casino/crash", {
    bet: 10,
    autoCashout: 3.3,
    idempotencyKey: `crash-bust-${stamp}`,
  });
  check(bust.status === 200 || bust.status === 201, "starts a second live round");
  const bustEvents = await streamRound(bust.data.id, 45_000);
  const bustFinal = bustEvents.reverse().find((e) => e?.status === "SETTLED");
  check(Boolean(bustFinal), "second round settles");
  if (bustFinal) {
    check(bustFinal.serverSeed.length === 64, "second round reveals its seed");
    check(Math.abs(crashPoint(bustFinal.serverSeed, bustFinal.clientSeed, bustFinal.nonce) - bustFinal.crashPoint) < 0.001, "second crash point recomputes");
    check(bustFinal.won === (bustFinal.crashPoint >= bustFinal.autoCashout), "second win flag matches");
    check(Math.abs((await wallet()) - (Number(after) - 10 + (bustFinal.won ? Number(bustFinal.payout) : 0))) < 0.01, "second round settles the wallet");
  }

  // Manual cash-out: play rounds with a far-away auto target, wait for the
  // multiplier to clear the hard-mode floor, then cash out before the bust.
  let manual: any = null;
  let manualBefore = 0;
  for (let attempt = 0; attempt < 40 && !manual; attempt += 1) {
    const candidateBefore = await wallet();
    const candidate = await req("POST", "/casino/crash", {
      bet: 10,
      autoCashout: 1000,
      idempotencyKey: `crash-manual-${stamp}-${attempt}`,
    });
    if (!(candidate.status === 200 || candidate.status === 201)) continue;
    const id = candidate.data.id;
    let tick: any = null;
    for (let i = 0; i < 600; i += 1) {
      await new Promise((r) => setTimeout(r, 100));
      const current = await req("GET", `/casino/crash/${id}`);
      if (current.status !== 200) continue;
      tick = current.data;
      if (tick.status === "SETTLED") break; // busted before 3.30x; try another round
      if (tick.multiplier >= 3.3) break;
    }
    if (!tick || tick.status === "SETTLED") continue;
    const cash = await req("POST", `/casino/crash/${id}/cashout`);
    if ((cash.status === 200 || cash.status === 201) && cash.data?.status === "SETTLED" && cash.data?.won) {
      manual = cash.data;
      manualBefore = candidateBefore;
    }
  }
  check(Boolean(manual), "manual cash-out settles a round above the hard-mode floor");
  if (manual) {
    check(manual.autoCashout === 1000, "manual round kept its auto target");
    check(manual.result?.status === "cashed", "manual round records a cashed result");
    check(Math.abs(Number(manual.result.cashOutMultiplier) - manual.multiplier) < 1e-9, "result carries the cash-out multiplier");
    check(typeof manual.result.cashOutAt === "string", "result carries the cash-out time");
    check(manual.crashPoint >= manual.multiplier - 1e-9, "crash point is above the cash-out multiplier");
    const expectedPayoutCents = Math.floor(1000 * manual.multiplier);
    check(
      Math.round(manual.payout * 100) === expectedPayoutCents,
      `manual payout = floor(stake × multiplier) (${manual.payout} vs ${expectedPayoutCents / 100})`,
    );
    const expectedCrash = crashPoint(manual.serverSeed, manual.clientSeed, manual.nonce);
    check(Math.abs(expectedCrash - manual.crashPoint) < 0.001, "manual crash point recomputes from the seed");
    const elapsed = Date.parse(manual.result.cashOutAt) - Date.parse(manual.startedAt);
    const curve = Math.floor((1 + (manual.crashPoint - 1) * Math.min(elapsed / crashDurationMs(manual.crashPoint), 1)) * 100) / 100;
    check(Math.abs(curve - manual.multiplier) < 1e-9, "cash-out multiplier matches the curve at cashOutAt");
    const afterManual = await wallet();
    check(
      Math.abs(Number(afterManual) - (Number(manualBefore) - 10 + Number(manual.payout))) < 0.01,
      "manual cash-out settles the wallet once",
    );
    const manualEntries = await ledger();
    const manualWins = manualEntries.filter((e) => e.refType === "CASINO_ROUND" && e.refId === manual.id && e.type === "CASINO_WIN");
    const manualStakes = manualEntries.filter((e) => e.refType === "CASINO_ROUND" && e.refId === manual.id && e.type === "CASINO_STAKE");
    check(manualStakes.length === 1, "manual round has one stake journal");
    check(manualWins.length === 1, "manual round has one win journal");

    // Repeating the cash-out returns the settled round without moving money.
    const replayCash = await req("POST", `/casino/crash/${manual.id}/cashout`);
    check(
      (replayCash.status === 200 || replayCash.status === 201) &&
        replayCash.data?.id === manual.id &&
        replayCash.data?.status === "SETTLED",
      "repeat cash-out returns the settled round",
    );
    check(Math.abs((await wallet()) - Number(afterManual)) < 0.01, "repeat cash-out does not move the wallet");
    check(
      (await ledger()).filter((e) => e.refType === "CASINO_ROUND" && e.refId === manual.id && e.type === "CASINO_WIN").length === 1,
      "repeat cash-out writes no second win journal",
    );
  }

  // Hard mode rejects a manual cash-out below 3.30x.
  let rejectedBelowFloor = false;
  for (let attempt = 0; attempt < 50 && !rejectedBelowFloor; attempt += 1) {
    const guarded = await req("POST", "/casino/crash", {
      bet: 10,
      autoCashout: 1000,
      idempotencyKey: `crash-guard-cash-${stamp}-${attempt}`,
    });
    if (!(guarded.status === 200 || guarded.status === 201)) continue;
    await new Promise((r) => setTimeout(r, 250));
    const tick = await req("GET", `/casino/crash/${guarded.data.id}`);
    if (tick.status !== 200 || tick.data?.status !== "RUNNING" || (tick.data?.multiplier ?? 0) >= 3.3) continue;
    const refused = await req("POST", `/casino/crash/${guarded.data.id}/cashout`);
    if (refused.status === 400 && /hard mode/i.test(JSON.stringify(refused.data))) rejectedBelowFloor = true;
  }
  check(rejectedBelowFloor, "hard mode rejects a manual cash-out below 3.30x");

  console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
  if (process.exitCode) process.exitCode = 1;
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});