import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/page";

import copy from "@lang/en-US/landing.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(copy.metadata.homeTitle, copy.metadata.homeDescription, "/", {
      absoluteTitle: true,
      socialTitle: copy.metadata.homeSocialTitle,
      socialDescription: copy.metadata.homeSocialDescription,
    }),
  component: View,
});
function View() {
  return <Page />;
}
