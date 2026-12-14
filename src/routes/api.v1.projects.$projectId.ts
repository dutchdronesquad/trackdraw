import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/v1/projects/$projectId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("PUT", "DELETE", "GET"),
      PUT: async ({ request, params }) => {
        const handler = await import("@/app/api/v1/projects/[projectId]/route");
        return handler.PUT(request, { params: Promise.resolve(params) });
      },
      DELETE: async ({ request, params }) => {
        const handler = await import("@/app/api/v1/projects/[projectId]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
      GET: async ({ request, params }) => {
        const handler = await import("@/app/api/v1/projects/[projectId]/route");
        return handler.GET(request, { params: Promise.resolve(params) });
      },
    },
  },
});
