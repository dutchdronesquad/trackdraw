import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/account/api-keys/$keyId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("DELETE", "PATCH"),
      DELETE: async ({ request, params }) => {
        const handler =
          await import("@/app/api/account/api-keys/[keyId]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
      PATCH: async ({ request, params }) => {
        const handler =
          await import("@/app/api/account/api-keys/[keyId]/route");
        return handler.PATCH(request, { params: Promise.resolve(params) });
      },
    },
  },
});
