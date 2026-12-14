import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/.well-known/$")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: async ({ request, params }) => {
        const handler = await import("@/app/.well-known/[...discovery]/route");
        return handler.GET(request, { params: Promise.resolve(params) });
      },
    },
  },
});
