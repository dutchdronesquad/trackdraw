import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";

export const PlanLimitSimulator = browserLazy<
  Parameters<typeof import("./MetricsCharts").PlanLimitSimulator>[0]
>(
  createClientOnlyFn(() =>
    import("./MetricsCharts").then((m) => ({ default: m.PlanLimitSimulator }))
  ),
  {}
);

export const MetricsWorkspace = browserLazy(
  createClientOnlyFn(() => import("./MetricsWorkspace")),
  {}
);
