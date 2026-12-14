import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/account/api-keys")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET", "POST"),
      GET: async ({ request }) => {
        const handler = await import("@/app/api/account/api-keys/route");
        return handler.GET(request);
      },
      POST: async ({ request }) => {
        const handler = await import("@/app/api/account/api-keys/route");
        return handler.POST(request);
      },
    },
  },
});
