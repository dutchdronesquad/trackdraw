import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { d1Databases } from "./d1_databases.mjs";
const target = process.argv[2];
assert.ok(["dev", "production"].includes(target), "Choose dev or production.");
const output = ".cloudflare/output/v1";
const workerDirectory = join(output, "workers/default");
const { buildContext } = JSON.parse(
  readFileSync(join(output, "config.json"), "utf8")
);
const config = JSON.parse(
  readFileSync(join(workerDirectory, "worker.config.json"), "utf8")
);
const production = target === "production";
assert.equal(buildContext.mode, target);
assert.equal(config.name, production ? "trackdraw" : "trackdraw-preview");
assert.deepEqual(config.env.NEXT_PUBLIC_SITE_URL, {
  type: "text",
  value: production ? "https://trackdraw.app" : "https://preview.trackdraw.app",
});
assert.deepEqual(config.env.NEXT_PUBLIC_APP_ENV, {
  type: "text",
  value: production ? "production" : "development",
});
assert.deepEqual(config.env.DB, {
  type: "d1",
  ...d1Databases[target],
});
assert.deepEqual(config.env.MEDIA_BUCKET, {
  type: "r2",
  name: production ? "trackdraw-media" : "trackdraw-preview-media",
});
assert.equal(config.env.ASSETS.type, "assets");
if (production) {
  assert.deepEqual(config.assets.runWorkerFirst, [
    "/*",
    "!/assets/*",
    "!/locales/*",
    "!/favicon.ico",
  ]);
} else {
  assert.equal(config.assets.runWorkerFirst, true);
  assert.deepEqual(config.env.PREVIEW_LOGIN_LIMIT?.simple, {
    limit: 5,
    period: 60,
  });
}
assert.deepEqual(
  config.triggers.map(({ type, schedule }) => [type, schedule]),
  [
    ["scheduled", "0 0 * * *"],
    ["scheduled", "15,30,45 * * * *"],
  ]
);
assert.equal(config.observability.enabled, true);
assert.equal(config.workersDev, false);
assert.equal(config.previewUrls, false);
assert.ok(config.compatibilityFlags.includes("nodejs_compat"));
function files(directory) {
  return readdirSync(directory).flatMap((name) => {
    const file = join(directory, name);
    return statSync(file).isDirectory() ? files(file) : [file];
  });
}
const serverFiles = files(join(workerDirectory, "bundle"));
const server = serverFiles.filter((file) => file.endsWith(".js"));
const assets = files(join(workerDirectory, "assets"));
const client = assets.filter((file) => file.endsWith(".js"));
// cf uploads the source maps it finds in the Worker bundle.
assert.ok(
  serverFiles.some((file) => file.endsWith(".js.map")),
  "Missing Worker source maps."
);
assert.ok(
  !assets.some((file) => file.endsWith(".map")),
  "Public assets must not include source maps."
);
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
// Workers Free allows 3 MiB compressed; the cf dry run is authoritative.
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
