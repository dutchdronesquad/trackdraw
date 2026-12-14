import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/dashboard/metrics/maintenance")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST"),
      POST: async ({ request }) => {
        const handler =
          await import("@/app/api/dashboard/metrics/maintenance/route");
        return handler.POST(request);
      },
    },
  },
});
