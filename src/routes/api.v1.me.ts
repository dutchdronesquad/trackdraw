import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/v1/me")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async ({ request }) => {
        const handler = await import("@/app/api/v1/me/route");
        return handler.GET(request);
      },
    },
  },
});
