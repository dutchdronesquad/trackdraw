import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/team-projects/editing")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST"),
      POST: async ({ request }) => {
        const handler = await import("@/app/api/team-projects/editing/route");
        return handler.POST(request);
      },
    },
  },
});
