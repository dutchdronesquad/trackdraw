import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "../../docs/guides/manifest.json";
import groups from "../../lang/en-US/guides/groups.json";

const directory = "lang/en-US/guides";
const slugs = Object.keys(manifest);

test("the guide index covers the English source and every group", () => {
  expect(readdirSync(directory).sort()).toEqual(
    ["groups", ...slugs].map((slug) => slug + ".json").sort()
  );
  expect([
    ...new Set(Object.values(manifest).map((page) => page.group)),
  ]).toEqual(Object.keys(groups));
});

for (const [slug, page] of Object.entries(manifest)) {
  test(`guide ${slug} has content for every anchor and valid references`, () => {
    const article = JSON.parse(
      readFileSync(`${directory}/${slug}.json`, "utf8")
    );
    for (const field of ["nav", "title", "intro", "aliases"]) {
      expect(article[field]).toMatch(/\S/);
    }
    expect(Object.keys(article.sections).sort()).toEqual(
      [...page.sections].sort()
    );
    for (const anchor of page.sections) {
      const section = article.sections[anchor];
      expect(section.heading).toMatch(/\S/);
      if (section.steps) {
        expect(section.steps.length).toBeGreaterThan(0);
        for (const step of section.steps) expect(step).toMatch(/\S/);
      } else {
        expect(section.body).toMatch(/\S/);
      }
    }
    for (const related of page.related) {
      expect(slugs).toContain(related);
      expect(related).not.toBe(slug);
    }
    if ("links" in page) {
      for (const anchor of Object.keys(page.links))
        expect(page.sections).toContain(anchor);
    }
  });
}
