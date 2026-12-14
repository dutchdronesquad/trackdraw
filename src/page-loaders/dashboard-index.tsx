import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";

import { getLocale } from "@/i18n/server";

import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { hasCapability } from "@/lib/server/authorization";
import { listAuditEvents } from "@/lib/server/audit";
import { getOverviewStats } from "@/lib/server/metrics";
import { getDailyCockpit } from "@/lib/server/dashboard-cockpit";
import { create24HourDateTimeFormatter } from "@/lib/date-time";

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
    const actor = await getCurrentUserFromHeaders(requestHeaders);

    if (!actor || !hasCapability(actor.role, "dashboard.overview.read")) {
      throw notFound();
    }

    const canReadAudit = hasCapability(actor.role, "audit.read");
    const canReadUsers = hasCapability(actor.role, "admin.users.read");
    const canReadMetrics = hasCapability(actor.role, "admin.metrics.read");
    const cockpitPromise = canReadMetrics
      ? getDailyCockpit().catch((error: unknown) => {
          console.error("Dashboard daily focus unavailable", error);
          return null;
        })
      : Promise.resolve(null);

    const [overviewStats, recentAuditEvents, cockpit] = await Promise.all([
      getOverviewStats(),
      canReadAudit ? listAuditEvents({ limit: 6 }) : Promise.resolve([]),
      cockpitPromise,
    ]);

    const locale = await getLocale();

    const updatedAt = cockpit
      ? create24HourDateTimeFormatter(locale, {
          timeZone: "Europe/Amsterdam",
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(cockpit.generatedAt))
      : null;

    return {
      generatedAt: Date.now(),
      canReadAudit,
      canReadUsers,
      canReadMetrics,
      overviewStats,
      recentAuditEvents,
      cockpit,
      updatedAt,
      metadata: { title: "Dashboard", robots: { index: false, follow: false } },
    };
  });
