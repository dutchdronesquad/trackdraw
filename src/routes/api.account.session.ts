import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/account/session")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async ({ request }) => {
        const handler = await import("@/app/api/account/session/route");
        return handler.GET(request);
      },
    },
  },
});
