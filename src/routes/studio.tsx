import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/studio/page";
import Layout from "@/app/studio/layout";
import copy from "@lang/en-US/landing.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/studio")({
  head: () =>
    pageHead(
      copy.metadata.studioTitle,
      copy.metadata.studioDescription,
      "/studio",
      {
        socialTitle: copy.metadata.studioSocialTitle,
        socialDescription: copy.metadata.studioSocialDescription,
      }
    ),
  component: View,
});
function View() {
  return (
    <Layout>
      <Page />
    </Layout>
  );
}
