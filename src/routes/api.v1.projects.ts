import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/v1/projects")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST", "GET"),
      POST: async ({ request }) => {
        const handler = await import("@/app/api/v1/projects/route");
        return handler.POST(request);
      },
      GET: async ({ request }) => {
        const handler = await import("@/app/api/v1/projects/route");
        return handler.GET(request);
      },
    },
  },
});
