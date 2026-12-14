import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "@/page-loaders/dashboard-users";
import Page from "@/app/dashboard/users/page";
export const Route = createFileRoute("/dashboard/users")({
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
