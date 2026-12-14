import type { RegisteredRouter } from "@tanstack/react-router";
import type { loadPage } from "@/page-loaders/dashboard-audit";
import { useTranslations, useLocale } from "use-intl";
import { Link } from "@tanstack/react-router";

import { Bell } from "lucide-react";

import AuditFilters from "@/components/dashboard/AuditFilters";
import DashboardAuditEventsTable from "@/components/dashboard/tables/AuditEventsTable";
import DashboardPageIntro from "@/components/dashboard/PageIntro";
import DashboardSiteHeader from "@/components/dashboard/SiteHeader";
import {
  auditEventCategories,
  type AuditEventCategory,
} from "@/lib/audit-events";

import { cn } from "@/lib/utils";

const allFilterValue = "__all__";

function pageHref(params: URLSearchParams, page: number) {
  const next = new URLSearchParams(params);
  next.set("page", String(page));
  return `/dashboard/audit?${next.toString()}`;
}

function categoryHref(
  params: URLSearchParams,
  value: AuditEventCategory | undefined
) {
  const next = new URLSearchParams(params);
  next.delete("page");
  next.delete("event");
  next.delete("type");
  if (value) next.set("category", value);
  else next.delete("category");
  if (next.get("range") === "30d") next.delete("range");
  const query = next.toString();
  return query ? `/dashboard/audit?${query}` : "/dashboard/audit";
}
export default function DashboardAuditPage({
  data,
}: {
  data: Awaited<ReturnType<typeof loadPage>>;
}) {
  const {
    category,
    range,
    customFrom,
    customTo,
    eventType,
    actor,
    target,
    search,
    result,
    currentParams: serializedParams,
    availableCategories,
    eventOptions,
    actorOptions,
    targetOptions,
    activeFilters,
  } = data;
  const currentParams = new URLSearchParams(serializedParams);
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  return (
    <>
      <DashboardSiteHeader
        parent={{ label: tCommon("labels.dashboard"), href: "/dashboard" }}
        title={t("pages.audit")}
      />
      <div className="flex flex-1 flex-col gap-5 p-4 pt-0">
        <DashboardPageIntro
          icon={Bell}
          title={t("pages.audit")}
          description={t("pages.auditIntro")}
          accent="bg-rose-500/10 text-rose-600 dark:text-rose-400"
        />
        <nav
          aria-label={t("audit.filters.category")}
          className="-mx-4 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {[
            undefined,
            ...auditEventCategories.filter(
              (value) => availableCategories.has(value) || value === category
            ),
          ].map((value) => {
            const active = category === value;
            return (
              <Link<RegisteredRouter, string, string>
                key={value ?? "all"}
                href={categoryHref(currentParams, value)}
                preload={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring/40 inline-flex h-8 shrink-0 items-center rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2",
                  active
                    ? "border-brand-primary/35 bg-brand-primary/6 text-foreground"
                    : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {value
                  ? t(`audit.categoryValues.${value}`)
                  : t("audit.filters.allCategories")}
              </Link>
            );
          })}
        </nav>
        <AuditFilters
          key={currentParams.toString()}
          values={{
            search,
            range,
            category: category ?? allFilterValue,
            event: eventType ?? allFilterValue,
            actor: actor ?? allFilterValue,
            target: target ?? allFilterValue,
            from: customFrom,
            to: customTo,
          }}
          labels={{
            title: t("audit.filters.title"),
            search: t("audit.filters.search"),
            searchPlaceholder: t("audit.filters.searchPlaceholder"),
            range: t("audit.filters.range"),
            category: t("audit.filters.category"),
            event: t("audit.filters.event"),
            actor: t("audit.filters.actor"),
            target: t("audit.filters.target"),
            dateRange: t("audit.filters.dateRange"),
            chooseDates: t("audit.filters.chooseDates"),
            clearDates: t("audit.filters.clearDates"),
            applyDateRange: t("audit.filters.applyDateRange"),
            clearAll: t("audit.filters.clearAll"),
            moreFilters: t("audit.filters.moreFilters"),
            filterDetails: t("audit.filters.filterDetails"),
            searchOptions: t("audit.filters.searchOptions"),
            noOptions: t("audit.filters.noOptions"),
            removeFilter: t("audit.filters.removeFilter"),
          }}
          rangeOptions={(
            ["24h", "7d", "30d", "90d", "all", "custom"] as const
          ).map((value) => ({
            value,
            label: t(`audit.rangeValues.${value}`),
          }))}
          categoryOptions={[
            {
              value: allFilterValue,
              label: t("audit.filters.allCategories"),
            },
            ...auditEventCategories
              .filter(
                (value) => availableCategories.has(value) || value === category
              )
              .map((value) => ({
                value,
                label: t(`audit.categoryValues.${value}`),
              })),
          ]}
          eventOptions={[
            { value: allFilterValue, label: t("audit.filters.allEvents") },
            ...eventOptions,
          ]}
          actorOptions={[
            { value: allFilterValue, label: t("audit.filters.allActors") },
            ...actorOptions,
            ...(actor && !actorOptions.some((option) => option.value === actor)
              ? [
                  {
                    value: actor,
                    label: t("audit.filters.unavailableSelection"),
                  },
                ]
              : []),
          ]}
          targetOptions={[
            { value: allFilterValue, label: t("audit.filters.allTargets") },
            ...targetOptions,
            ...(target &&
            !targetOptions.some((option) => option.value === target)
              ? [
                  {
                    value: target,
                    label: t("audit.filters.unavailableSelection"),
                  },
                ]
              : []),
          ]}
          activeFilters={activeFilters}
          locale={locale}
        />
        <DashboardAuditEventsTable
          events={result.events}
          total={result.total}
          page={result.page}
          pageCount={result.pageCount}
          previousHref={
            result.page > 1 ? pageHref(currentParams, result.page - 1) : null
          }
          nextHref={
            result.page < result.pageCount
              ? pageHref(currentParams, result.page + 1)
              : null
          }
        />
      </div>
    </>
  );
}
