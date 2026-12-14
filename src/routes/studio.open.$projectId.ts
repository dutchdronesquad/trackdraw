import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/studio/open/$projectId")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async ({ request, params }) => {
        const handler = await import("@/app/studio/open/[projectId]/route");
        return handler.GET(request, { params: Promise.resolve(params) });
      },
    },
  },
});
