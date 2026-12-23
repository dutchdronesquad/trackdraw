import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { findSections, slugs, type Catalog } from "@/app/docs/catalog";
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
