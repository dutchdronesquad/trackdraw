import { createServerFn } from "@tanstack/react-start";
import type { GrowthCustomRange } from "@/lib/metrics-growth";
const localization = createServerFn({ method: "GET" })
  .validator((range: GrowthCustomRange) => range)
  .handler(async ({ data: range }) => {
    const { readLocalizationDemand } =
      await import("@/lib/server/dashboard-metrics-actions");
    return readLocalizationDemand(range);
  });
const insights = createServerFn({ method: "GET" })
  .validator((range: GrowthCustomRange) => range)
  .handler(async ({ data: range }) => {
    const { readProductInsights } =
      await import("@/lib/server/dashboard-metrics-actions");
    return readProductInsights(range);
  });
export function loadLocalizationDemand(range: GrowthCustomRange) {
  return localization({ data: range });
}
export function loadProductInsights(range: GrowthCustomRange) {
  return insights({ data: range });
}
