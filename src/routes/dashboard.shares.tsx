import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "@/page-loaders/dashboard-shares";
import Page from "@/app/dashboard/shares/page";
export const Route = createFileRoute("/dashboard/shares")({
  loader: () => loadPage(),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.metadata.title ?? "Dashboard"} · TrackDraw` },
    ],
  }),
  component: View,
});
function View() {
  return <Page data={Route.useLoaderData()} />;
}
