import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/account/mcp-connections/$consentId")(
  {
    server: {
      handlers: {
        ...httpMethodFallbacks("DELETE"),
        DELETE: async ({ request, params }) => {
          const handler =
            await import("@/app/api/account/mcp-connections/[consentId]/route");
          return handler.DELETE(request, { params: Promise.resolve(params) });
        },
      },
    },
  }
);
