import { useTranslations } from "use-intl";
import { AlertTriangle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { McpConsent } from "@/components/mcp/consent";

import type { loadConsent } from "@/page-loaders/mcp";
export default function ConsentPage({
  request,
}: {
  request: Awaited<ReturnType<typeof loadConsent>>;
}) {
  const t = useTranslations("login.mcp");
  if (request) return <McpConsent request={request} />;

  return (
    <AuthShell
      backdrop="field-ladder"
      homeLabel={t("brand")}
      back={{ href: "/studio", label: t("backToStudio") }}
      labelledBy="consent-invalid-title"
    >
      <span className="flex size-11 items-center justify-center rounded-xl bg-amber-500/14 text-amber-600 dark:text-amber-400">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <h1
        id="consent-invalid-title"
        className="mt-4 text-2xl font-semibold tracking-tight"
      >
        {t("invalidTitle")}
      </h1>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {t("invalidBody")}
      </p>
      <Button className="mt-7 h-11 w-full" asChild>
        <Link to="/studio" preload={false}>
          {t("backToStudio")}
        </Link>
      </Button>
    </AuthShell>
  );
}
