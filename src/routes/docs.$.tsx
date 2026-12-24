import { createFileRoute, notFound } from "@tanstack/react-router";
import { DocsPage } from "@/app/docs/DocsPage";
import { pages, type Catalog } from "@/app/docs/catalog";
import { pageHead } from "@/lib/page-head";
import copy from "@lang/en-US/landing.json";
export const Route = createFileRoute("/docs/$")({
  loader: ({ params, context }) => {
    const slug = params._splat;
    if (!slug || !Object.hasOwn(pages, slug)) throw notFound();
    const { title, intro } = (
      context.i18n.messages.guides as unknown as Catalog
    )[slug];
    return { title, intro, slug };
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(loaderData.title, loaderData.intro, "/docs/" + loaderData.slug)
      : pageHead(copy.docs.missing, copy.docs.missingIntro, "/docs", {
          index: false,
        }),
  notFoundComponent: () => <DocsPage missing />,
  component: View,
});
function View() {
  return <DocsPage slug={Route.useLoaderData().slug} />;
}
