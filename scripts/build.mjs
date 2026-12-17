import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const isWindows = process.platform === "win32";
const ext = isWindows ? ".cmd" : "";

const steps = [
  {
    file: resolve("apps/api/node_modules/prisma/build/index.js"),
    cwd: "apps/api",
    args: ["generate"],
  },
  { file: resolve("apps/api/node_modules/.bin/nest" + ext), cwd: "apps/api", args: ["build"] },
  { file: resolve("apps/web/node_modules/.bin/next" + ext), cwd: "apps/web", args: ["build"] },
];

let failed = false;
for (const step of steps) {
  console.log(`→ ${step.file} ${step.args.join(" ")}`);
  const result = spawnSync(step.file, step.args, {
    cwd: resolve(process.cwd(), step.cwd),
    stdio: "inherit",
    shell: isWindows,
  });
  if (result.status !== 0) {
    failed = true;
    break;
  }
}

process.exit(failed ? 1 : 0);