import type { loadPage } from "@/page-loaders/dashboard-metrics";
import { useTranslations } from "use-intl";

import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
import { MetricsWorkspace } from "@/components/dashboard/MetricsChartsLoader";

export default function DashboardMetricsPage({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const {
    now,
    metrics,
    growthByRange,
    growthTimeline,
    cockpit,
    explorer,
    localizationDemand,
    insights,
    canRunMaintenance,
    lastUpdated,
  } = data;
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tMetrics = useTranslations("dashboard.metrics");

  return (
    <>
      <DashboardSiteHeader
        parent={{ label: tCommon("labels.dashboard"), href: "/dashboard" }}
        title={t("pages.metrics")}
      />
      <main className="flex w-full min-w-0 flex-1 flex-col gap-5 p-4 pt-0">
        <MetricsWorkspace
          metrics={metrics}
          insights={insights}
          growthByRange={growthByRange}
          growthTimeline={growthTimeline}
          cockpit={cockpit}
          explorer={explorer}
          localizationDemand={localizationDemand}
          canRunMaintenance={canRunMaintenance}
          header={{
            title: tMetrics("explorer.header.title"),
            subtitle: tMetrics("explorer.header.subtitle"),
            updatedLabel: tMetrics("explorer.header.updated"),
            lastUpdated,
            dateTime: now.toISOString(),
          }}
        />
      </main>
    </>
  );
}
