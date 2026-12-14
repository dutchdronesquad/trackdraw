import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/v1/projects/$projectId/overlay")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async ({ request, params }) => {
        const handler =
          await import("@/app/api/v1/projects/[projectId]/overlay/route");
        return handler.GET(request, { params: Promise.resolve(params) });
      },
    },
  },
});
