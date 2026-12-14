import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/admin/teams")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET", "POST"),
      GET: async ({ request }) => {
        const handler = await import("@/app/api/admin/teams/route");
        return handler.GET(request);
      },
      POST: async ({ request }) => {
        const handler = await import("@/app/api/admin/teams/route");
        return handler.POST(request);
      },
    },
  },
});
