import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
assert.ok(
  !existsSync("dist/server"),
  "UI previews must not publish a server bundle."
);
assert.ok(existsSync("dist/client/_shell.html"));
assert.equal(
  JSON.parse(readFileSync("dist/client/ui-preview/session.json", "utf8")),
  null
);
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(directory, entry.name))
      : [join(directory, entry.name)]
  );
}
const secrets = [
  process.env.BETTER_AUTH_SECRET,
  process.env.PLUNK_API_KEY,
].filter((value) => value && value.length >= 16);
for (const file of files("dist/client")) {
  assert.ok(
    !file.endsWith(".map"),
    "UI previews must not publish source maps."
  );
  if (!file.endsWith(".js")) continue;
  const source = readFileSync(file, "utf8");
  assert.ok(
    !source.includes("cloudflare:workers"),
    `Cloudflare server import in ${file}`
  );
  assert.ok(
    !source.includes("PLUNK_API_KEY"),
    `Server mail boundary in ${file}`
  );
  for (const secret of secrets)
    assert.ok(!source.includes(secret), `Server secret value in ${file}`);
}
console.log(
  "Static UI shell, anonymous session and client/server boundaries passed."
);
