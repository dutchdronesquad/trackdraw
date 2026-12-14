import { createFileRoute, Outlet } from "@tanstack/react-router";
export const Route = createFileRoute("/mcp")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: Outlet,
});
