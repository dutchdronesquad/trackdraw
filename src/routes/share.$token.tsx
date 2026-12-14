import { createFileRoute, notFound } from "@tanstack/react-router";
import { loadPublicShare } from "@/page-loaders/public-share";
import Page from "@/app/share/[token]/page";
import NotFound from "@/app/share/[token]/not-found";
import copy from "@lang/en-US/share.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/share/$token")({
  validateSearch: (search: Record<string, unknown>) => ({
    view: typeof search.view === "string" ? search.view : undefined,
  }),
  loader: async ({ params }) => {
    const data = await loadPublicShare({ data: params.token });
    if (data.resolvedShare.status === "invalid") throw notFound();
    return data;
  },
  head: ({ loaderData, params }) =>
    loaderData
      ? pageHead(
          loaderData.title,
          loaderData.description,
          `/share/${encodeURIComponent(params.token)}`,
          { index: false }
        )
      : pageHead(
          copy.metadata.title,
          copy.metadata.description,
          `/share/${encodeURIComponent(params.token)}`,
          { index: false }
        ),
  notFoundComponent: NotFound,
  component: View,
});
function View() {
  const data = Route.useLoaderData();
  const { token } = Route.useParams();
  const { view } = Route.useSearch();
  return <Page token={token} view={view} resolvedShare={data.resolvedShare} />;
}
