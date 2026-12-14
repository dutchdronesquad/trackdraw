import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/product-events/preference")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET", "PUT"),
      GET: async ({ request }) => {
        const handler =
          await import("@/app/api/product-events/preference/route");
        return handler.GET(request);
      },
      PUT: async ({ request }) => {
        const handler =
          await import("@/app/api/product-events/preference/route");
        return handler.PUT(request);
      },
    },
  },
});
