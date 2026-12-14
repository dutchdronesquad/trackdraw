import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getRequestHeaders } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";

import { getTranslations } from "@/i18n/server";

import {
  auditEventCategories,
  auditEventTitleKeys,
  getAuditEventCategory,
  type AuditEventCategory,
} from "@/lib/audit-events";
import { listAuditEventFacets, queryAuditEvents } from "@/lib/server/audit";
import { getCurrentUserFromHeaders } from "@/lib/server/auth-session";
import { hasCapability } from "@/lib/server/authorization";

async function generateMetadata() {
  const t = await getTranslations("dashboard");
  const tCommon = await getTranslations("common");

  return {
    title: `${tCommon("labels.dashboard")} ${t("pages.audit")}`,
    robots: { index: false, follow: false },
  };
}
type AuditRange = "24h" | "7d" | "30d" | "90d" | "all" | "custom";
const allFilterValue = "__all__";

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
function filterValue(value: string | undefined) {
  const normalizedValue = value?.trim();
  return normalizedValue && normalizedValue !== allFilterValue
    ? normalizedValue
    : undefined;
}
function identityFilterValue(value: string | undefined) {
  const normalizedValue = filterValue(value);
  if (!normalizedValue) return undefined;
  return normalizedValue.includes(":")
    ? normalizedValue
    : `user:${normalizedValue}`;
}
function parseCategory(value: string | undefined) {
  return auditEventCategories.includes(value as AuditEventCategory)
    ? (value as AuditEventCategory)
    : undefined;
}
function parseRange(value: string | undefined): AuditRange {
  if (
    value === "24h" ||
    value === "7d" ||
    value === "30d" ||
    value === "90d" ||
    value === "all" ||
    value === "custom"
  ) {
    return value;
  }
  return "30d";
}
function dateBoundary(value: string | undefined, endOfDay: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return undefined;
  }
  return `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`;
}
function rangeStart(range: AuditRange) {
  if (range === "all" || range === "custom") return undefined;
  const hours = range === "24h" ? 24 : Number.parseInt(range, 10) * 24;
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}
function formatUnknownEventType(eventType: string) {
  return eventType
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" · ");
}

function clearFilterHref(params: URLSearchParams, keys: string[]) {
  const next = new URLSearchParams(params);
  keys.forEach((key) => next.delete(key));
  if (next.get("range") === "30d") next.delete("range");
  const query = next.toString();
  return query ? `/dashboard/audit?${query}` : "/dashboard/audit";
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
  .handler(async ({ data: queryData }) => {
    const searchParams = Promise.resolve(queryData);
    const requestHeaders = new Headers(getRequestHeaders());
    const currentUser = await getCurrentUserFromHeaders(requestHeaders);

    if (!currentUser || !hasCapability(currentUser.role, "audit.read")) {
      throw notFound();
    }

    const resolvedSearchParams = searchParams ? await searchParams : {};
    const legacyType = firstValue(resolvedSearchParams.type);
    const category =
      parseCategory(firstValue(resolvedSearchParams.category)) ??
      (legacyType === "account"
        ? "Account"
        : legacyType === "gallery"
          ? "Gallery"
          : undefined);
    const requestedRange = parseRange(firstValue(resolvedSearchParams.range));
    const requestedFrom = firstValue(resolvedSearchParams.from);
    const requestedTo = firstValue(resolvedSearchParams.to);
    const validCustomRange =
      requestedRange === "custom" &&
      Boolean(dateBoundary(requestedFrom, false)) &&
      Boolean(dateBoundary(requestedTo, true)) &&
      requestedFrom! <= requestedTo!;
    const range =
      requestedRange === "custom" && !validCustomRange ? "30d" : requestedRange;
    const customFrom = range === "custom" ? requestedFrom : undefined;
    const customTo = range === "custom" ? requestedTo : undefined;
    const requestedPage = Number.parseInt(
      firstValue(resolvedSearchParams.page) ?? "1",
      10
    );
    const eventType = filterValue(firstValue(resolvedSearchParams.event));
    const actor = identityFilterValue(firstValue(resolvedSearchParams.actor));
    const target = identityFilterValue(firstValue(resolvedSearchParams.target));
    const search = firstValue(resolvedSearchParams.q)?.trim();
    const from =
      range === "custom" ? dateBoundary(customFrom, false) : rangeStart(range);
    const to = range === "custom" ? dateBoundary(customTo, true) : undefined;
    const [result, facets] = await Promise.all([
      queryAuditEvents({
        page: Number.isFinite(requestedPage) ? requestedPage : 1,
        pageSize: 25,
        category,
        eventTypes: eventType ? [eventType] : undefined,
        actor,
        target,
        search: search || undefined,
        from,
        to,
      }),
      listAuditEventFacets({ category, from, to }),
    ]);
    const t = await getTranslations("dashboard");

    const currentParams = new URLSearchParams();
    if (search) currentParams.set("q", search);
    if (category) currentParams.set("category", category);
    if (eventType) currentParams.set("event", eventType);
    if (actor) currentParams.set("actor", actor);
    if (target) currentParams.set("target", target);
    currentParams.set("range", range);
    if (range === "custom" && customFrom && customTo) {
      currentParams.set("from", customFrom);
      currentParams.set("to", customTo);
    }
    const availableCategories = new Set(
      facets.eventTypes.map(getAuditEventCategory)
    );
    const eventOptions = facets.eventTypes.map((value) => ({
      value,
      label: auditEventTitleKeys[value]
        ? t(`audit.eventTitles.${auditEventTitleKeys[value]}`)
        : formatUnknownEventType(value),
      category: getAuditEventCategory(value),
    }));
    const actorOptions = facets.actors.map((identity) => ({
      value: identity.value,
      label:
        identity.email && identity.email !== identity.label
          ? `${identity.label} (${identity.email})`
          : identity.label === "system"
            ? t("audit.fallback.systemActor")
            : identity.label,
      group: t(`audit.filters.identityGroups.${identity.kind}`),
    }));
    const targetOptions = facets.targets.map((identity) => ({
      value: identity.value,
      label:
        identity.email && identity.email !== identity.label
          ? `${identity.label} (${identity.email})`
          : identity.label,
      group: t(`audit.filters.identityGroups.${identity.kind}`),
    }));
    const activeFilters = [
      search
        ? {
            key: "search",
            label: `${t("audit.filters.search")}: ${search}`,
            href: clearFilterHref(currentParams, ["q"]),
          }
        : null,
      range !== "30d"
        ? {
            key: "range",
            label:
              range === "custom" && customFrom && customTo
                ? `${customFrom} – ${customTo}`
                : t(`audit.rangeValues.${range}`),
            href: clearFilterHref(currentParams, ["range", "from", "to"]),
          }
        : null,
      category
        ? {
            key: "category",
            label: t(`audit.categoryValues.${category}`),
            href: clearFilterHref(currentParams, ["category", "event"]),
          }
        : null,
      eventType
        ? {
            key: "event",
            label:
              eventOptions.find((option) => option.value === eventType)
                ?.label ?? formatUnknownEventType(eventType),
            href: clearFilterHref(currentParams, ["event"]),
          }
        : null,
      actor
        ? {
            key: "actor",
            label: `${t("audit.filters.actor")}: ${actorOptions.find((option) => option.value === actor)?.label ?? t("audit.filters.unavailableSelection")}`,
            href: clearFilterHref(currentParams, ["actor"]),
          }
        : null,
      target
        ? {
            key: "target",
            label: `${t("audit.filters.target")}: ${targetOptions.find((option) => option.value === target)?.label ?? t("audit.filters.unavailableSelection")}`,
            href: clearFilterHref(currentParams, ["target"]),
          }
        : null,
    ].filter((filter): filter is NonNullable<typeof filter> => filter !== null);

    return {
      category,
      range,
      customFrom,
      customTo,
      eventType,
      actor,
      target,
      search,
      from,
      to,
      result,
      currentParams: currentParams.toString(),
      availableCategories,
      eventOptions,
      actorOptions,
      targetOptions,
      activeFilters,
      metadata: await generateMetadata(),
    };
  });
