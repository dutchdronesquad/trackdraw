import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/v1/projects/$projectId/editing")({
  server: {
    handlers: {
      ...httpMethodFallbacks("POST"),
      POST: async ({ request, params }) => {
        const handler =
          await import("@/app/api/v1/projects/[projectId]/editing/route");
        return handler.POST(request, { params: Promise.resolve(params) });
      },
    },
  },
});
