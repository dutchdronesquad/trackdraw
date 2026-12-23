import { Link2 } from "lucide-react";
import { useTranslations } from "use-intl";
import DashboardPageIntro from "@/components/dashboard/PageIntro";
import DashboardSharesManager from "@/components/dashboard/SharesManager";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";

import type { loadPage } from "@/page-loaders/dashboard-shares";
export default function Page({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const { shares, currentUser } = data;
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  return (
    <>
      <DashboardSiteHeader
        parent={{ label: tCommon("labels.dashboard"), href: "/dashboard" }}
        title={t("pages.shares")}
      />
      <div className="flex flex-1 flex-col gap-6 p-4 pt-0">
        <DashboardPageIntro
          icon={Link2}
          title={t("pages.shares")}
          description={t("pages.sharesIntro")}
          accent="bg-orange-500/10 text-orange-700 dark:text-orange-400"
        />
        <DashboardSharesManager
          currentUserRole={currentUser.role}
          initialShares={shares}
        />
      </div>
    </>
  );
}
