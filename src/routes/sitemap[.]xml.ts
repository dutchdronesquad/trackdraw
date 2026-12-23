import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
import sitemap from "@/app/sitemap";
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async () => {
        const pages = await sitemap();
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(({ url, lastModified, changeFrequency, priority }) => `<url><loc>${url}</loc>${!lastModified ? "" : `<lastmod>${lastModified.toISOString()}</lastmod>`}<changefreq>${changeFrequency}</changefreq><priority>${priority}</priority></url>`).join("")}</urlset>`;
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
