import { useTranslations } from "use-intl";
import { Link } from "@tanstack/react-router";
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
    <main className="bg-background text-foreground flex min-h-screen items-center justify-center px-6 py-12">
      <div className="max-w-md space-y-5">
        <h1 className="text-2xl font-semibold">{t("invalidTitle")}</h1>
        <p className="text-muted-foreground text-sm leading-6">
          {t("invalidBody")}
        </p>
        <Link
          to="/studio"
          preload={false}
          className="text-brand-primary text-sm"
        >
          {t("backToStudio")}
        </Link>
      </div>
    </main>
  );
}
