import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/dashboard/api-keys/$keyId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("DELETE"),
      DELETE: async ({ request, params }) => {
        const handler =
          await import("@/app/api/dashboard/api-keys/[keyId]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
    },
  },
});
