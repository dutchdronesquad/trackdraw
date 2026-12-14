import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
import { getTranslations } from "@/i18n/server";

import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { hasCapability } from "@/lib/server/authorization";
import { getAdminMetrics } from "@/lib/server/metrics";
async function generateMetadata() {
  const t = await getTranslations("dashboard.metrics.planningPage");
  return {
    title: t("metadataTitle"),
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

    const metrics = await getAdminMetrics();

    const accountsWithContent = metrics.userDistribution.filter(
      ([projects, shares, presets]) => projects > 0 || shares > 0 || presets > 0
    ).length;

    return { metrics, accountsWithContent, metadata: await generateMetadata() };
  });
