import { getSiteUrl } from "@/lib/seo";

import manifest from "../../docs/guides/manifest.json";
export default async function sitemap() {
  const siteUrl = getSiteUrl();
  const now = new Date();

  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/studio`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/bio`,
      changeFrequency: "weekly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    ...["/docs", ...Object.keys(manifest).map((slug) => "/docs/" + slug)].map(
      (path) => ({
        url: siteUrl + path,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.7,
      })
    ),
  ];
}
