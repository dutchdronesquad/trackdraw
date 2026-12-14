import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
import { getSiteUrl } from "@/lib/seo";
export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: () =>
        new Response(
          `User-Agent: *\nAllow: /\n\nSitemap: ${getSiteUrl()}/sitemap.xml\nHost: ${getSiteUrl()}\n`,
          { headers: { "Content-Type": "text/plain; charset=utf-8" } }
        ),
    },
  },
});
