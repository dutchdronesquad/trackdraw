import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/bio/page";

import copy from "@lang/en-US/landing.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/bio")({
  head: () =>
    pageHead(copy.bio.metadata.title, copy.bio.metadata.description, "/bio"),
  component: View,
});
function View() {
  return <Page />;
}
