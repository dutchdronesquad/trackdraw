import { KeyRound } from "lucide-react";
import { useTranslations } from "use-intl";
import DashboardPageIntro from "@/components/dashboard/PageIntro";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
import DashboardApiKeysManager from "@/components/dashboard/ApiKeysManager";

import type { loadPage } from "@/page-loaders/dashboard-api-keys";
export default function Page({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const { apiKeys } = data;
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  return (
    <>
      <DashboardSiteHeader
        parent={{ label: tCommon("labels.dashboard"), href: "/dashboard" }}
        title={t("pages.apiKeys")}
      />
      <div className="flex flex-1 flex-col gap-6 p-4 pt-0">
        <DashboardPageIntro
          icon={KeyRound}
          title={t("pages.apiKeys")}
          description={t("pages.apiKeysIntro")}
          accent="bg-violet-500/10 text-violet-700 dark:text-violet-400"
        />
        <DashboardApiKeysManager
          initialKeys={apiKeys}
          canRevoke={data.canRevoke}
        />
      </div>
    </>
  );
}
