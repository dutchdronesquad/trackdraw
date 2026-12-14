import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/contact/page";

import copy from "@lang/en-US/landing.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead(
      copy.contact.metadata.title,
      copy.contact.metadata.description,
      "/contact"
    ),
  component: View,
});
function View() {
  return <Page />;
}
