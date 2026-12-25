import { getSiteUrl, isDevelopmentBuild } from "@/lib/seo";

export default function robots() {
  if (isDevelopmentBuild()) return "User-Agent: *\nDisallow: /\n";

  const siteUrl = getSiteUrl();
  return `User-Agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\nHost: ${siteUrl}\n`;
}
