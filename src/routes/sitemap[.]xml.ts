import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
import { getSiteUrl } from "@/lib/seo";
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: () => {
        const now = new Date().toISOString();
        const pages = [
          ["/", "weekly", 1],
          ["/studio", "monthly", 0.8],
          ["/bio", "weekly", 0.5],
          ["/contact", "yearly", 0.5],
          ["/privacy", "yearly", 0.3],
          ["/terms", "yearly", 0.3],
        ] as const;
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(([path, frequency, priority]) => `<url><loc>${new URL(path, getSiteUrl()).href}</loc>${path === "/bio" ? "" : `<lastmod>${now}</lastmod>`}<changefreq>${frequency}</changefreq><priority>${priority}</priority></url>`).join("")}</urlset>`;
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
