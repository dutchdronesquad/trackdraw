import figures from "@/app/docs/figures.json";
import landing from "@lang/en-US/landing.json";
import { expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { findSections, pages, slugs, type Catalog } from "@/app/docs/catalog";
import { getRouteNamespaces } from "@/i18n/route-namespaces";

const guides = Object.fromEntries(
  slugs.map((slug) => [
    slug,
    JSON.parse(readFileSync("lang/en-US/guides/" + slug + ".json", "utf8")),
  ])
) as Catalog;

it.each([
  ["ceiling", "edit-race-line", "check-clearance"],
  ["iframe cop", "share", "embed-a-track"],
  ["lost project", "save-and-restore", "restore-a-version"],
  ["4k", "video", "frame-and-export"],
  ["warning", "track-check", "open-track-check"],
])("routes %s to the relevant section", (query, slug, id) => {
  expect(findSections(guides, query)[0]).toMatchObject({ slug, id });
});

it("limits results and indexes only user guides", () => {
  const results = findSections(guides, "the");
  expect(results).toHaveLength(7);
  for (const slug of slugs)
    expect(results.filter((r) => r.slug === slug).length).toBeLessThanOrEqual(
      2
    );
  for (const q of ["a", "  ", "lap timer firmware", "SDK", "OAuth"])
    expect(findSections(guides, q)).toEqual([]);
  expect(getRouteNamespaces("/docs/share")).toContain("guides");
  for (const path of [
    "/",
    "/studio",
    "/api/docs",
    "/mcp",
    "/share/token",
    "/embed/token",
  ])
    expect(getRouteNamespaces(path)).not.toContain("guides");
});

it("places guide images inside existing sections and ships every theme and phone variant", () => {
  for (const [slug, page] of Object.entries(pages)) {
    for (const [anchor, { id, after }] of Object.entries(page.images ?? {})) {
      const section = guides[slug].sections[anchor];
      expect(section).toBeDefined();
      expect(after).toBeLessThanOrEqual(
        section.body?.split("\n\n").length ?? 0
      );
      if (id === "clearance") continue;
      const frame = figures[id as keyof typeof figures];
      const copy =
        landing.docs.figures[id as keyof typeof landing.docs.figures];
      expect(copy.alt).toMatch(/\S/);
      const names = [frame.base];
      if ("phone" in frame) names.push(...frame.phone.map(({ base }) => base));
      if ("pair" in frame) names.push(frame.pair);
      for (const name of names) {
        for (const suffix of "themed" in frame && frame.themed
          ? ["-light", "-dark"]
          : [""]) {
          const path = `public/assets/guides/${name}${suffix}.webp`;
          expect(existsSync(path), path).toBe(true);
        }
      }
    }
  }
});
