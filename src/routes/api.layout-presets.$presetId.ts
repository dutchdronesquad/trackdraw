import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/layout-presets/$presetId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("PATCH", "DELETE"),
      PATCH: async ({ request, params }) => {
        const handler =
          await import("@/app/api/layout-presets/[presetId]/route");
        return handler.PATCH(request, { params: Promise.resolve(params) });
      },
      DELETE: async ({ request, params }) => {
        const handler =
          await import("@/app/api/layout-presets/[presetId]/route");
        return handler.DELETE(request, { params: Promise.resolve(params) });
      },
    },
  },
});
