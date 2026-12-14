import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/projects/$projectId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET", "DELETE"),
      GET: async ({ request, params }) => {
        const handler = await import("@/app/api/projects/[projectId]/route");
        return handler.GET(request, { params: Promise.resolve(params) });
      },
      DELETE: async ({ request, params }) => {
        const handler = await import("@/app/api/projects/[projectId]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
    },
  },
});
