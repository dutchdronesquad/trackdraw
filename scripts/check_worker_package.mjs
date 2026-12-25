import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
const target = process.argv[2];
assert.ok(["dev", "production"].includes(target), "Choose dev or production.");
const config = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"));
const production = target === "production";
assert.equal(config.name, production ? "trackdraw" : "trackdraw-preview");
assert.equal(
  config.vars.NEXT_PUBLIC_SITE_URL,
  production ? "https://trackdraw.app" : "https://preview.trackdraw.app"
);
assert.equal(
  config.vars.NEXT_PUBLIC_APP_ENV,
  production ? "production" : "development"
);
assert.equal(
  config.d1_databases.find((value) => value.binding === "DB")?.database_name,
  production ? "trackdraw" : "trackdraw-dev"
);
assert.equal(
  config.r2_buckets.find((value) => value.binding === "MEDIA_BUCKET")
    ?.bucket_name,
  production ? "trackdraw-media" : "trackdraw-preview-media"
);
if (!production) {
  assert.equal(config.assets.run_worker_first, true);
  assert.equal(config.assets.binding, "ASSETS");
  assert.deepEqual(
    config.ratelimits.find((rule) => rule.name === "PREVIEW_LOGIN_LIMIT")
      ?.simple,
    { limit: 5, period: 60 }
  );
}
assert.deepEqual(config.triggers.crons, ["0 0 * * *", "15,30,45 * * * *"]);
assert.equal(config.keep_vars, true);
assert.equal(config.upload_source_maps, true);
assert.equal(config.observability.enabled, true);
assert.equal(config.workers_dev, false);
assert.equal(config.preview_urls, false);
assert.ok(config.compatibility_flags.includes("nodejs_compat"));
function files(directory) {
  return readdirSync(directory).flatMap((name) => {
    const file = join(directory, name);
    return statSync(file).isDirectory() ? files(file) : [file];
  });
}
const server = files("dist/server").filter((file) => file.endsWith(".js"));
const client = files("dist/client").filter((file) => file.endsWith(".js"));
// Shared Better Auth client metadata contains secret variable names, but no server values.
// Check actual local/injected secret values and forbidden runtime imports independently.
const localVars = existsSync(".dev.vars")
  ? readFileSync(".dev.vars", "utf8")
  : "";
const secrets = [
  process.env.BETTER_AUTH_SECRET,
  process.env.AUTH_SECRET,
  process.env.PLUNK_API_KEY,
  process.env.PREVIEW_PASSWORD,
  ...[
    ...localVars.matchAll(
      /^(?:BETTER_AUTH_SECRET|AUTH_SECRET|PLUNK_API_KEY|PREVIEW_PASSWORD)=(.+)$/gm
    ),
  ].map((match) => match[1]),
].filter((value) => value && value.length >= 16);
for (const file of client) {
  const source = readFileSync(file, "utf8");
  for (const boundary of [
    "PREVIEW_PASSWORD",
    "PLUNK_API_KEY",
    "cloudflare:workers",
  ])
    assert.ok(
      !source.includes(boundary),
      `Server boundary ${boundary} in ${file}`
    );
  for (const secret of secrets)
    assert.ok(!source.includes(secret), `Server secret value in ${file}`);
  assert.ok(
    !/process\.env\.(BETTER_AUTH_SECRET|AUTH_SECRET)/.test(source),
    `Server environment access in ${file}`
  );
}
const raw = server.reduce((sum, file) => sum + statSync(file).size, 0);
const gzip = gzipSync(
  Buffer.concat(server.map((file) => readFileSync(file)))
).length;
// Workers Free allows 3 MiB compressed; Wrangler's dry run is authoritative.
assert.ok(
  gzip < 3 * 1024 * 1024,
  "Worker exceeds the 3 MiB compressed repository budget."
);
console.log(
  JSON.stringify({
    target,
    worker: config.name,
    serverModules: server.length,
    serverBytes: raw,
    estimatedGzipBytes: gzip,
    compressedBudgetBytes: 3 * 1024 * 1024,
    clientModules: client.length,
    clientServerBoundary: "passed",
  })
);
