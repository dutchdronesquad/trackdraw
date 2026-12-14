import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/teams/succession")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET", "POST"),
      GET: async ({ request }) => {
        const handler = await import("@/app/api/teams/succession/route");
        return handler.GET(request);
      },
      POST: async ({ request }) => {
        const handler = await import("@/app/api/teams/succession/route");
        return handler.POST(request);
      },
    },
  },
});
