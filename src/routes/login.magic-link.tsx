import { createFileRoute } from "@tanstack/react-router";
import Page from "@/app/login/magic-link/page";
import { createTranslator } from "use-intl/core";
export const Route = createFileRoute("/login/magic-link")({
  head: ({ match }) => {
    const t = createTranslator({
      ...match.context.i18n,
      namespace: "login.magicLinkVerify",
    });
    return { meta: [{ title: `${t("title")} · TrackDraw` }] };
  },
  component: Page,
});
