import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/privacy/page";
import copy from "@lang/en-US/legal.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(copy.privacy.metaTitle, copy.privacy.metaDescription, "/privacy"),
  component: Page,
});
