import { createFileRoute, Outlet } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { createTranslator } from "use-intl/core";
export const Route = createFileRoute("/login")({
  head: ({ match }) => {
    const t = createTranslator({
      ...match.context.i18n,
      namespace: "login.metadata",
    });
    return pageHead(t("title"), t("description"), "/login", {
      index: false,
      follow: false,
    });
  },
  component: Outlet,
});
