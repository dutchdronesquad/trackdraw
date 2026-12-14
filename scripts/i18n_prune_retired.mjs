#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";

const root = process.env.TRACKDRAW_I18N_ROOT
  ? resolve(process.env.TRACKDRAW_I18N_ROOT)
  : fileURLToPath(new URL("..", import.meta.url));
const policyPath = join(root, "lang", "i18n-policy.json");
const original = readFileSync(policyPath, "utf8");
const policy = JSON.parse(original);

function catalogKeys(value, prefix = "", keys = new Set()) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child !== null && typeof child === "object") {
      catalogKeys(child, path, keys);
    } else {
      keys.add(path);
    }
  }
  return keys;
}

const remaining = {};
let removed = 0;
for (const [namespace, retired] of Object.entries(
  policy.retiredSourceKeys ?? {}
)) {
  // Read every mapped target before writing anything. A malformed catalog must
  // fail the export rather than silently remove its integrity exceptions.
  const targetKeys = new Set();
  for (const [locale, directory] of Object.entries(policy.localeDirectories)) {
    if (locale === "en") continue;
    const path = join(root, "lang", directory, `${namespace}.json`);
    // Missing target namespaces intentionally use the English fallback.
    if (!existsSync(path)) continue;
    catalogKeys(JSON.parse(readFileSync(path, "utf8")), "", targetKeys);
  }
  const retained = retired.filter((key) => targetKeys.has(key));
  removed += retired.length - retained.length;
  if (retained.length) remaining[namespace] = retained;
}

if (removed > 0) {
  if (Object.keys(remaining).length) policy.retiredSourceKeys = remaining;
  else delete policy.retiredSourceKeys;
  writeFileSync(
    policyPath,
    await format(JSON.stringify(policy), {
      ...(await resolveConfig(policyPath)),
      filepath: policyPath,
    })
  );
}
console.log(
  `Removed ${removed} retired source key(s) absent from all target catalogs.`
);
