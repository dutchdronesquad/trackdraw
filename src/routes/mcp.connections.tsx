import { createFileRoute } from "@tanstack/react-router";
import { loadConnections } from "@/page-loaders/mcp";
import { McpConnections } from "@/components/mcp/connections";
export const Route = createFileRoute("/mcp/connections")({
  loader: () => loadConnections(),
  component: View,
});
function View() {
  return <McpConnections initialConnections={Route.useLoaderData()} />;
}
