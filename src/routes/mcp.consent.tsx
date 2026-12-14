import { createFileRoute } from "@tanstack/react-router";
import { loadConsent } from "@/page-loaders/mcp";
import { parseRouteSearch, stringifyUrlSearch } from "@/lib/url-search";
import Page from "@/app/mcp/consent/page";
export const Route = createFileRoute("/mcp/consent")({
  validateSearch: parseRouteSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    loadConsent({ data: stringifyUrlSearch(deps).slice(1) }),
  component: View,
});
function View() {
  return <Page request={Route.useLoaderData()} />;
}
