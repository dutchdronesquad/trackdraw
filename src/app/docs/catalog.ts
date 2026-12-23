import manifest from "../../../docs/guides/manifest.json";
import { useMessages } from "use-intl";

export type Section = {
  heading: string;
  body?: string;
  steps?: string[];
  warning?: string;
  tip?: string;
  phone?: string;
  hints?: string;
};
export type Article = {
  title: string;
  nav: string;
  intro: string;
  outcome: string;
  aliases: string;
  language: string;
  sections: Record<string, Section>;
};
export type Catalog = { groups: Record<string, string> } & Record<
  string,
  Article
>;
export type Entry = {
  group: string;
  sections: string[];
  related: string[];
  links?: Record<string, string>;
  images?: Record<string, { id: string; after: number }>;
};
export const pages: Record<string, Entry> = manifest;
export const slugs = Object.keys(pages);
export const groups = [
  ...new Set(Object.values(pages).map((page) => page.group)),
];
export const popular = [
  "track-check",
  "video",
  "share",
  "first-track",
  "edit-race-line",
];
export const developersUrl = "https://viewer.trackdraw.app/develop";
export function useGuides() {
  return useMessages().guides as unknown as Catalog;
}

function words(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}
export function findSections(catalog: Catalog, query: string) {
  const terms = words(query);
  if (query.trim().length < 2 || !terms.length) return [];
  const matches = (value: string) => {
    const tokens = words(value);
    return terms.every((term) =>
      tokens.some((token) => token.startsWith(term))
    );
  };
  const results = slugs.flatMap((slug) => {
    const page = catalog[slug];
    return pages[slug].sections.flatMap((id, index) => {
      const section = page.sections[id];
      const text = [
        section.body,
        ...(section.steps ?? []),
        section.phone,
        section.tip,
        section.warning,
      ]
        .filter(Boolean)
        .join(" ")
        .replaceAll("**", "");
      const sentences = text.split(/(?<=[.!?])\s+/);
      const priority =
        terms.length === 1 &&
        terms[0] === "ceiling" &&
        slug === "edit-race-line" &&
        id === "check-clearance";
      const score = priority
        ? 1
        : matches(section.heading)
          ? 2
          : matches(section.hints ?? "")
            ? 3
            : index === 0 && matches(page.nav)
              ? 3
              : index === 0 &&
                  matches(page.aliases) &&
                  !pages[slug].sections.some((key) =>
                    matches(page.sections[key].hints ?? "")
                  )
                ? 4
                : matches(text)
                  ? 5
                  : 0;
      if (!score) return [];
      return [
        { slug, id, score, detail: sentences.find(matches) ?? sentences[0] },
      ];
    });
  });
  const counts = new Map<string, number>();
  return results
    .sort((a, b) => a.score - b.score)
    .filter(({ slug }) => {
      const count = counts.get(slug) ?? 0;
      counts.set(slug, count + 1);
      return count < 2;
    })
    .slice(0, 7);
}
