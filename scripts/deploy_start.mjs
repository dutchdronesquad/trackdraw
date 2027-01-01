import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [target, ...args] = process.argv.slice(2);
const worker =
  target === "dev"
    ? "trackdraw-preview"
    : target === "production"
      ? "trackdraw"
      : null;
const config = ".cloudflare/output/v1/workers/default/worker.config.json";
const tag = process.env.NEXT_PUBLIC_APP_VERSION;
const dryRun = args.length === 1 && args[0] === "--dry-run";

if (!worker || (args.length && !dryRun)) {
  throw new Error(
    "Usage: npm run deploy:worker -- <dev|production> [--dry-run]"
  );
}
if (!tag) {
  throw new Error("Set NEXT_PUBLIC_APP_VERSION to tag the Worker.");
}
if (JSON.parse(readFileSync(config, "utf8")).name !== worker) {
  throw new Error(`Expected ${config} to target ${worker}.`);
}

execFileSync(process.execPath, ["scripts/check_worker_package.mjs", target], {
  stdio: "inherit",
});

// Upload the checked build. Every resource already exists, so provision none.
execFileSync(
  "cf",
  [
    "deploy",
    "--prebuilt",
    "--no-provision",
    "--mode",
    target,
    "--tag",
    tag,
    "--message",
    `Deploy ${tag}`,
    ...(dryRun ? ["--dry-run"] : []),
  ],
  { stdio: "inherit" }
);
