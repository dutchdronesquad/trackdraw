import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

let fixtureRoot = "";

function writeJson(path: string, value: unknown) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function runScript(
  name: "i18n_check.mjs" | "i18n_sync_assets.mjs" | "i18n_prune_retired.mjs"
) {
  return spawnSync(process.execPath, [join(process.cwd(), "scripts", name)], {
    encoding: "utf8",
    env: { ...process.env, TRACKDRAW_I18N_ROOT: fixtureRoot },
  });
}

describe("Crowdin pilot catalog scripts", () => {
  beforeEach(() => {
    fixtureRoot = mkdtempSync(join(tmpdir(), "trackdraw-i18n-pilot-"));
    mkdirSync(join(fixtureRoot, "lang", "en-US"), { recursive: true });
    mkdirSync(join(fixtureRoot, "lang", "nl-NL"), { recursive: true });
    mkdirSync(join(fixtureRoot, "src"), { recursive: true });
    writeJson(join(fixtureRoot, "lang", "i18n-policy.json"), {
      localeDirectories: {
        en: "en-US",
        nl: "nl-NL",
      },
      englishOnlyNamespaces: [],
    });
    writeJson(join(fixtureRoot, "lang", "en-US", "common.json"), {
      nested: { translated: "Source", missing: "Fallback" },
      bullets: ["One", "Two"],
      greeting: "Hello {name}",
    });
    writeJson(join(fixtureRoot, "lang", "nl-NL", "common.json"), {
      nested: { translated: "Vertaald" },
      bullets: ["Eén"],
      greeting: "Hallo {name}",
    });
  });

  afterEach(() => {
    const rootToRemove = fixtureRoot;
    fixtureRoot = "";

    if (rootToRemove) {
      rmSync(rootToRemove, { recursive: true, force: true });
    }
  });

  it("generates complete assets by merging target messages over English", () => {
    const result = runScript("i18n_sync_assets.mjs");
    expect(result.status, result.stderr).toBe(0);

    const generated = JSON.parse(
      readFileSync(
        join(fixtureRoot, "public", "locales", "nl-NL", "common.json"),
        "utf8"
      )
    );
    expect(generated).toEqual({
      nested: { translated: "Vertaald", missing: "Fallback" },
      bullets: ["Eén", "Two"],
      greeting: "Hallo {name}",
    });
  });

  it("publishes only listed guides and falls back per article until complete", () => {
    const docs = join(fixtureRoot, "docs", "guides");
    mkdirSync(docs, { recursive: true });
    writeJson(join(docs, "manifest.json"), { first: {}, second: {} });
    for (const dir of ["en-US", "nl-NL"]) {
      const folder = join(fixtureRoot, "lang", dir, "guides");
      mkdirSync(folder);
      writeJson(join(folder, "groups.json"), { start: "Start" });
      writeJson(join(folder, "draft.json"), { title: "Draft" });
      writeJson(join(folder, "first.json"), { title: dir });
      writeJson(join(folder, "second.json"), {
        title: dir,
        steps: dir === "en-US" ? ["Place", "Turn"] : ["Plaats"],
      });
    }
    const result = runScript("i18n_sync_assets.mjs");
    expect(result.status, result.stderr).toBe(0);
    const guides = JSON.parse(
      readFileSync(
        join(fixtureRoot, "public/locales/nl-NL/guides.json"),
        "utf8"
      )
    );
    expect(guides).toEqual({
      groups: { start: "Start" },
      first: { title: "nl-NL", language: "nl-NL" },
      second: { title: "en-US", steps: ["Place", "Turn"], language: "en-US" },
    });
  });

  it("allows missing target keys while reporting their English fallbacks", () => {
    const result = runScript("i18n_check.mjs");

    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain("2 English fallback(s)");
  });

  it("generates English fallback assets while Spanish catalogs await Crowdin", () => {
    writeJson(join(fixtureRoot, "lang", "i18n-policy.json"), {
      localeDirectories: { en: "en-US", nl: "nl-NL", es: "es-ES" },
      englishOnlyNamespaces: [],
    });

    const check = runScript("i18n_check.mjs");
    expect(check.status, check.stdout + check.stderr).toBe(0);
    const sync = runScript("i18n_sync_assets.mjs");
    expect(sync.status, sync.stderr).toBe(0);
    expect(
      JSON.parse(
        readFileSync(
          join(fixtureRoot, "public", "locales", "es-ES", "common.json"),
          "utf8"
        )
      )
    ).toEqual(
      JSON.parse(
        readFileSync(join(fixtureRoot, "lang", "en-US", "common.json"), "utf8")
      )
    );
  });

  it("uses English fallback for missing target namespace files", () => {
    writeJson(join(fixtureRoot, "lang", "en-US", "editor.json"), {
      title: "Editor",
    });
    const result = runScript("i18n_check.mjs");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("3 English fallback(s)");
  });

  it("allows explicitly retired source keys until Crowdin removes target translations", () => {
    writeJson(join(fixtureRoot, "lang", "i18n-policy.json"), {
      localeDirectories: { en: "en-US", nl: "nl-NL" },
      englishOnlyNamespaces: [],
      retiredSourceKeys: { common: ["oldMenu"] },
    });
    writeJson(join(fixtureRoot, "lang", "nl-NL", "common.json"), {
      oldMenu: "Oud menu",
    });
    const allowed = runScript("i18n_check.mjs");
    expect(allowed.status, allowed.stdout + allowed.stderr).toBe(0);

    writeJson(join(fixtureRoot, "lang", "nl-NL", "common.json"), {
      oldMenu: "Oud menu",
      unknown: "Niet toegestaan",
    });
    const rejected = runScript("i18n_check.mjs");
    expect(rejected.status).toBe(1);
    expect(rejected.stdout).toContain("1 extra key(s)");
    expect(rejected.stdout).toContain("unknown");
  });

  it("prunes only retirements absent from every mapped target and is idempotent", () => {
    const policyPath = join(fixtureRoot, "lang", "i18n-policy.json");
    writeJson(policyPath, {
      localeDirectories: { en: "en-US", nl: "nl-NL", de: "de-DE", es: "es-ES" },
      englishOnlyNamespaces: [],
      retiredSourceKeys: {
        common: ["oldMenu", "nested.oldHint"],
        editor: ["oldAction"],
      },
    });
    mkdirSync(join(fixtureRoot, "lang", "de-DE"));
    const targetPath = join(fixtureRoot, "lang", "de-DE", "common.json");
    writeJson(targetPath, { nested: { oldHint: "Bleibt" } });
    const targetBefore = readFileSync(targetPath, "utf8");
    const result = runScript("i18n_prune_retired.mjs");
    expect(result.status, result.stderr).toBe(0);
    expect(
      JSON.parse(readFileSync(policyPath, "utf8")).retiredSourceKeys
    ).toEqual({ common: ["nested.oldHint"] });
    expect(readFileSync(targetPath, "utf8")).toBe(targetBefore);
    const pruned = readFileSync(policyPath, "utf8");
    expect(runScript("i18n_prune_retired.mjs").status).toBe(0);
    expect(readFileSync(policyPath, "utf8")).toBe(pruned);

    writeJson(targetPath, {});
    expect(runScript("i18n_prune_retired.mjs").status).toBe(0);
    expect(JSON.parse(readFileSync(policyPath, "utf8"))).not.toHaveProperty(
      "retiredSourceKeys"
    );
    expect(runScript("i18n_check.mjs").status).toBe(0);
  });

  it("does not write the policy when a target catalog is malformed", () => {
    const policyPath = join(fixtureRoot, "lang", "i18n-policy.json");
    writeJson(policyPath, {
      localeDirectories: { en: "en-US", nl: "nl-NL" },
      retiredSourceKeys: { common: ["oldMenu"], editor: ["oldAction"] },
    });
    writeFileSync(join(fixtureRoot, "lang", "nl-NL", "editor.json"), "{");
    const original = readFileSync(policyPath, "utf8");
    expect(runScript("i18n_prune_retired.mjs").status).toBe(1);
    expect(readFileSync(policyPath, "utf8")).toBe(original);
  });

  it("still rejects malformed target namespace files", () => {
    writeFileSync(join(fixtureRoot, "lang", "nl-NL", "common.json"), "{");
    const result = runScript("i18n_check.mjs");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("invalid namespace file: common.json");
  });

  it("validates Spanish translations once Crowdin supplies a namespace", () => {
    mkdirSync(join(fixtureRoot, "lang", "es-ES"));
    writeJson(join(fixtureRoot, "lang", "i18n-policy.json"), {
      localeDirectories: { en: "en-US", nl: "nl-NL", es: "es-ES" },
      englishOnlyNamespaces: [],
    });
    writeJson(join(fixtureRoot, "lang", "es-ES", "common.json"), {
      greeting: "Missing placeholder",
    });
    const result = runScript("i18n_check.mjs");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("greeting has different placeholders");
  });

  it("still rejects placeholder mismatches", () => {
    writeJson(join(fixtureRoot, "lang", "nl-NL", "common.json"), {
      greeting: "Hallo",
    });

    const result = runScript("i18n_check.mjs");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("greeting has different placeholders");
  });

  it.each(["i18n_check.mjs", "i18n_sync_assets.mjs"] as const)(
    "reports a missing English locale mapping in %s",
    (script) => {
      writeJson(join(fixtureRoot, "lang", "i18n-policy.json"), {
        localeDirectories: { nl: "nl-NL" },
        englishOnlyNamespaces: [],
      });

      const result = runScript(script);

      expect(result.status).toBe(1);
      expect(result.stderr).toContain("localeDirectories.en");
    }
  );

  it.each(["i18n_check.mjs", "i18n_sync_assets.mjs"] as const)(
    "reports a missing mapped English source directory in %s",
    (script) => {
      writeJson(join(fixtureRoot, "lang", "i18n-policy.json"), {
        localeDirectories: {
          en: "missing-source",
          nl: "nl-NL",
        },
        englishOnlyNamespaces: [],
      });

      const result = runScript(script);

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'directory "missing-source" for locale "en" does not exist'
      );
    }
  );
});
