import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/v1/openapi.json")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async () => {
        const handler = await import("@/app/api/v1/openapi.json/route");
        return handler.GET();
      },
    },
  },
});
