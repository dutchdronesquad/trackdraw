import { httpMethodFallbacks } from "@/lib/http-route-methods";
import { createFileRoute } from "@tanstack/react-router";
import robots from "@/app/robots";
export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      ...httpMethodFallbacks("GET"),
      GET: () =>
        new Response(robots(), {
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
    },
  },
});
