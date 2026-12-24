import { createFileRoute } from "@tanstack/react-router";
import { DocsPage } from "@/app/docs/DocsPage";
import { pageHead } from "@/lib/page-head";
import copy from "@lang/en-US/landing.json";
export const Route = createFileRoute("/docs/")({
  head: () =>
    pageHead(copy.docs.title, copy.docs.intro, "/docs", {
      absoluteTitle: true,
    }),
  component: () => <DocsPage />,
});
