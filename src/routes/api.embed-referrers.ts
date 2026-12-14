import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/embed-referrers")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST"),
      POST: async ({ request }) => {
        const handler = await import("@/app/api/embed-referrers/route");
        return handler.POST(request);
      },
    },
  },
});
