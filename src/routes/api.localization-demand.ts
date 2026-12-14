import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/localization-demand")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST"),
      POST: async ({ request }) => {
        const handler = await import("@/app/api/localization-demand/route");
        return handler.POST(request);
      },
    },
  },
});
