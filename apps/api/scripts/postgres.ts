import { execSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const root = resolve(process.cwd(), "..");
const dataDir = resolve(homedir(), ".kestrel-pg/data");
const pidFile = resolve(root, ".kestrel-pg/postgres.pid");
const port = 5433;
const user = "postgres";
const password = "postgres";
const dbName = "kestrel";

const client = () =>
  new pg.Client({ host: "127.0.0.1", port, user, password, database: "postgres" });

async function isUp(): Promise<boolean> {
  try {
    const c = client();
    await c.connect();
    await c.query("SELECT 1");
    await c.end();
    return true;
  } catch {
    return false;
  }
}

async function ensureDatabase(): Promise<void> {
  const c = client();
  await c.connect();
  const res = await c.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (res.rowCount === 0) await c.query(`CREATE DATABASE "${dbName}"`);
  await c.end();
}

async function startServer(): Promise<void> {
  mkdirSync(resolve(root, ".kestrel-pg"), { recursive: true });
  if (await isUp()) {
    console.log("PostgreSQL is already running on port 5433");
    return;
  }
  const embedded = new EmbeddedPostgres({
    database: "postgres",
    user,
    password,
    port,
    databaseDir: dataDir,
  });
  if (!existsSync(resolve(dataDir, "postgresql.conf"))) {
    console.log("Initialising embedded PostgreSQL (first run only)...");
    await embedded.initialise();
  }
  await embedded.start();
  await ensureDatabase();
  writeFileSync(pidFile, String(process.pid));
  console.log(`PostgreSQL ready on http://localhost:${port} (database: ${dbName})`);
}

function stopServer(): void {
  if (!existsSync(pidFile)) {
    console.log("PostgreSQL is not running (no pid file).");
    return;
  }
  const pid = readFileSync(pidFile, "utf8").trim();
  try {
    spawn("taskkill", ["/pid", pid, "/T", "/F"], { stdio: "ignore" });
    console.log("PostgreSQL stopped.");
  } catch {
    console.log("Stopped PostgreSQL request sent.");
  }
  rmSync(pidFile, { force: true });
}

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (await isUp()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("PostgreSQL did not start in time");
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? "start";

  if (command === "start") {
    await startServer();
    await waitForServer();
    console.log("Keep this process running while the API is running. Ctrl+C to stop.");
    setInterval(() => undefined, 1 << 30);
  } else if (command === "stop") {
    stopServer();
  } else if (command === "reset") {
    stopServer();
    rmSync(dataDir, { recursive: true, force: true });
    await startServer();
    await waitForServer();
    execSync("pnpm prisma:deploy", { stdio: "inherit", cwd: root });
    execSync("pnpm prisma:seed", { stdio: "inherit", cwd: root });
    console.log("Database reset and seeded.");
    setInterval(() => undefined, 1 << 30);
  } else if (command === "status") {
    console.log((await isUp()) ? "PostgreSQL is running" : "PostgreSQL is stopped");
  } else {
    console.log("Usage: tsx scripts/postgres.ts start|stop|reset|status");
    process.exit(1);
  }
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});