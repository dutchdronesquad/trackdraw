import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/dashboard/users")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async ({ request }) => {
        const handler = await import("@/app/api/dashboard/users/route");
        return handler.GET(request);
      },
    },
  },
});
