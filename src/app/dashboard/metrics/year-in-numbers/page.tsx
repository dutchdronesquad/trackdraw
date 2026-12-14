import type { loadPage } from "@/page-loaders/dashboard-metrics-year-in-numbers";
import { useTranslations } from "use-intl";

import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
import { YearInNumbersView } from "@/components/dashboard/YearInNumbersView";

export default function YearInNumbersPage({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const { now, report } = data;
  const t = useTranslations("dashboard.yearInNumbers");
  const tCommon = useTranslations("common");

  return (
    <>
      <DashboardSiteHeader
        parent={{ label: tCommon("labels.dashboard"), href: "/dashboard" }}
        title={t("title")}
      />
      <main className="flex min-w-0 flex-1 flex-col gap-5 p-4 pt-0 pb-6">
        <YearInNumbersView report={report} currentYear={now.getUTCFullYear()} />
      </main>
    </>
  );
}
