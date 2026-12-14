import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
import { getLocale, getTranslations } from "@/i18n/server";

import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { hasCapability } from "@/lib/server/authorization";
import { getDailyCockpit } from "@/lib/server/dashboard-cockpit";
import {
  getAdminMetrics,
  getGrowthByRange,
  getGrowthTimeline,
  getProductInsights,
} from "@/lib/server/metrics";
import { getMetricsExplorerData } from "@/lib/server/metrics-explorer";
import { getLocalizationDemandMetrics } from "@/lib/server/localization-demand";
import { create24HourDateTimeFormatter } from "@/lib/date-time";
async function generateMetadata() {
  const t = await getTranslations("dashboard");
  const tCommon = await getTranslations("common");

  return {
    title: `${tCommon("labels.dashboard")} ${t("pages.metrics")}`,
    robots: { index: false, follow: false },
  };
}
export const loadPage = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(
    z.record(
      z.string(),
      z.union([z.string(), z.array(z.string()), z.undefined()])
    )
  )
  .handler(async () => {
    const requestHeaders = new Headers(getRequestHeaders());
    const currentUser = await getCurrentUserFromHeaders(requestHeaders);

    if (
      !currentUser ||
      !hasCapability(currentUser.role, "admin.metrics.read")
    ) {
      throw notFound();
    }

    // oxlint-disable-next-line react/purity -- server component renders once per request
    const now = new Date();
    const [metrics, growthByRange, growthTimeline, cockpit, explorer] =
      await Promise.all([
        getAdminMetrics(),
        getGrowthByRange(),
        getGrowthTimeline(),
        getDailyCockpit(now),
        getMetricsExplorerData(now),
      ]);

    const [localizationDemand, insights] = await Promise.all([
      getLocalizationDemandMetrics(now, growthByRange["3m"]),
      getProductInsights(growthByRange["3m"], now),
    ]);

    const canRunMaintenance = hasCapability(
      currentUser.role,
      "admin.metrics.run"
    );

    const locale = await getLocale();
    const lastUpdated = create24HourDateTimeFormatter(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(now);

    return {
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
      metadata: await generateMetadata(),
    };
  });
