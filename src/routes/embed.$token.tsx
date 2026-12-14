import { createFileRoute } from "@tanstack/react-router";
import { loadEmbed } from "@/page-loaders/public-share";
import Page from "@/app/embed/[token]/page";
import { pageHead } from "@/lib/page-head";
import { createTranslator } from "use-intl/core";
export const Route = createFileRoute("/embed/$token")({
  validateSearch: (search: Record<string, unknown>) => ({
    view: typeof search.view === "string" ? search.view : undefined,
  }),
  loader: ({ params }) => loadEmbed({ data: params.token }),
  head: ({ params, match }) => {
    const t = createTranslator({
      ...match.context.i18n,
      namespace: "share.metadata",
    });
    return pageHead(
      t("embedTitle"),
      t("embedDescription"),
      `/embed/${encodeURIComponent(params.token)}`,
      { index: false, follow: false }
    );
  },
  component: View,
});
function View() {
  const data = Route.useLoaderData();
  const { token } = Route.useParams();
  const { view } = Route.useSearch();
  return <Page token={token} view={view} data={data} />;
}
