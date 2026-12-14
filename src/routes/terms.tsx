import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/terms/page";
import copy from "@lang/en-US/legal.json";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead(copy.terms.metaTitle, copy.terms.metaDescription, "/terms"),
  component: Page,
});
