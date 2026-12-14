import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/dashboard/users/$userId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET", "PATCH", "DELETE"),
      GET: async ({ request, params }) => {
        const handler =
          await import("@/app/api/dashboard/users/[userId]/route");
        return handler.GET(request, { params: Promise.resolve(params) });
      },
      PATCH: async ({ request, params }) => {
        const handler =
          await import("@/app/api/dashboard/users/[userId]/route");
        return handler.PATCH(request, { params: Promise.resolve(params) });
      },
      DELETE: async ({ request, params }) => {
        const handler =
          await import("@/app/api/dashboard/users/[userId]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
    },
  },
});
