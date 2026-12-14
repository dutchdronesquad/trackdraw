import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/dashboard/shares/$token")({
  server: {
    handlers: {
      ...httpMethodFallbacks("PATCH", "DELETE"),
      PATCH: async ({ request, params }) => {
        const handler =
          await import("@/app/api/dashboard/shares/[token]/route");
        return handler.PATCH(request, { params: Promise.resolve(params) });
      },
      DELETE: async ({ request, params }) => {
        const handler =
          await import("@/app/api/dashboard/shares/[token]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
    },
  },
});
