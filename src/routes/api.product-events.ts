import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/product-events")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST"),
      POST: async ({ request }) => {
        const handler = await import("@/app/api/product-events/route");
        return handler.POST(request);
      },
    },
  },
});
