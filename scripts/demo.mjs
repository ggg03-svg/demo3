// Client demo on http://localhost:3002:  node scripts/demo.mjs  (add --build after changing the site)
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const env = { ...process.env, NEXT_PUBLIC_DEMO: "1", DATA_DIR: ".data-demo", NEXT_TELEMETRY_DISABLED: "1" };
const next = (...args) => spawnSync(process.execPath, ["node_modules/next/dist/bin/next", ...args], { stdio: "inherit", env }).status;
if (process.argv.includes("--build") || !existsSync(".next-demo/BUILD_ID")) {
  if (next("build")) process.exit(1);
}
process.exit(next("start", "-p", "3002"));
