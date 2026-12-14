import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "@/page-loaders/dashboard-metrics-year-in-numbers";
import Page from "@/app/dashboard/metrics/year-in-numbers/page";
import { pageHead } from "@/lib/page-head";
import { SITE_DESCRIPTION } from "@/lib/seo";
import { parseRouteSearch } from "@/lib/url-search";
export const Route = createFileRoute("/dashboard/metrics/year-in-numbers")({
  validateSearch: parseRouteSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => loadPage({ data: deps }),
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.metadata.title ?? "Dashboard",
      SITE_DESCRIPTION,
      "/dashboard/metrics/year-in-numbers",
      { index: false, follow: false }
    ),
  component: View,
});
function View() {
  return <Page data={Route.useLoaderData()} />;
}
