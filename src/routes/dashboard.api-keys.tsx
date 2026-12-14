import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "@/page-loaders/dashboard-api-keys";
import Page from "@/app/dashboard/api-keys/page";
export const Route = createFileRoute("/dashboard/api-keys")({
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
