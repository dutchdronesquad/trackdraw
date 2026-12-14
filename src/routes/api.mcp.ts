import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      ...httpMethodFallbacks(
        "POST",
        "GET",
        "DELETE",
        "PUT",
        "PATCH",
        "OPTIONS"
      ),
      POST: async ({ request }) => {
        const handler = await import("@/app/api/mcp/route");
        return handler.POST(request);
      },
      GET: async ({ request }) => {
        const handler = await import("@/app/api/mcp/route");
        return handler.GET(request);
      },
      DELETE: async ({ request }) => {
        const handler = await import("@/app/api/mcp/route");
        return handler.DELETE(request);
      },
      PUT: async ({ request }) => {
        const handler = await import("@/app/api/mcp/route");
        return handler.PUT(request);
      },
      PATCH: async ({ request }) => {
        const handler = await import("@/app/api/mcp/route");
        return handler.PATCH(request);
      },
      OPTIONS: async ({ request }) => {
        const handler = await import("@/app/api/mcp/route");
        return handler.OPTIONS(request);
      },
    },
  },
});
