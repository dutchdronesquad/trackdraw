import { execFileSync } from "node:child_process";
import { d1Databases } from "./d1_databases.mjs";

const [target, ...args] = process.argv.slice(2);
if (args.length || !["local", "dev", "production"].includes(target)) {
  throw new Error("Usage: node scripts/migrate_d1.mjs local|dev|production");
}

// The local runtime uses the preview configuration, so it shares that ID.
const { id } = d1Databases[target === "production" ? "production" : "dev"];
execFileSync(
  "cf",
  [
    "d1",
    "migrations",
    "apply",
    id,
    "--dir",
    "migrations",
    ...(target === "local" ? ["--local"] : []),
  ],
  { stdio: "inherit" }
);
