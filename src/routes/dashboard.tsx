import { createFileRoute, Outlet } from "@tanstack/react-router";
import { loadDashboard } from "@/page-loaders/dashboard";
import Layout from "@/app/dashboard/layout";
export const Route = createFileRoute("/dashboard")({
  loader: () => loadDashboard(),
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: View,
});
function View() {
  return (
    <Layout data={Route.useLoaderData()}>
      <Outlet />
    </Layout>
  );
}
