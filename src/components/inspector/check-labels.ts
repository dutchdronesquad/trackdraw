import type { useTranslations } from "use-intl";
import { getShapeKindLabel, type Translate } from "@/lib/track/items/registry";
import type { TrackPreflightIssue } from "@/lib/track/preflight";
import type { Shape } from "@/lib/types";
function getRouteWarningLabel(
  issue: Extract<TrackPreflightIssue, { type: "route-warning" }>,
  t: ReturnType<typeof useTranslations<"inspector">>
) {
  switch (issue.warningKind) {
    case "ceiling":
      return t("polyline.ceilingWarning");
    case "stub":
      return t("elevationChart.warnings.stub.shortLabel");
    case "steep":
      return t("elevationChart.warnings.steep.shortLabel");
    case "turn-radius":
      return t("elevationChart.warnings.turn-radius.shortLabel");
    case "hairpin":
      return t("elevationChart.warnings.hairpin.shortLabel");
    case "close-points":
      return t("elevationChart.warnings.close-points.shortLabel");
    case "spacing-shift":
      return t("elevationChart.warnings.spacing-shift.shortLabel");
    case "rhythm-break":
      return t("elevationChart.warnings.rhythm-break.shortLabel");
  }
}

function getTimingIssueLabel(
  issue: Extract<TrackPreflightIssue, { type: "timing" }>,
  t: ReturnType<typeof useTranslations<"inspector">>
) {
  switch (issue.timingIssueType) {
    case "duplicate-start-finish":
      return t("preflight.issues.duplicateStartFinish");
    case "duplicate-timing-id":
      return t("preflight.issues.duplicateTimingId");
    case "missing-route":
      return t("preflight.issues.timingMissingRoute");
    case "missing-split-id":
      return t("preflight.issues.missingSplitId");
    case "missing-start-finish":
      return t("preflight.issues.missingStartFinish");
    case "multiple-routes":
      return t("preflight.issues.multipleRoutes");
    case "timing-point-off-route":
      return t("preflight.issues.timingPointOffRoute");
  }
}

export function getIssueLabel(
  issue: TrackPreflightIssue,
  target: Shape | undefined,
  t: ReturnType<typeof useTranslations<"inspector">>,
  tShapes: Translate
) {
  if (issue.type === "route-warning") {
    return getRouteWarningLabel(issue, t);
  }
  if (issue.type === "timing") {
    return getTimingIssueLabel(issue, t);
  }
  if (issue.type === "inventory-shortage") {
    return t("preflight.issues.inventoryShortage", {
      count: issue.missing,
      kind: getShapeKindLabel(issue.inventoryKind, tShapes),
    });
  }
  if (issue.type === "missing-route") {
    return t("preflight.issues.missingRoute");
  }
  if (issue.type === "no-route-matches") {
    return t("preflight.issues.noRouteMatches");
  }

  const shape = target;
  return t("preflight.issues.offRoute", {
    name:
      shape?.name?.trim() ||
      (shape ? getShapeKindLabel(shape.kind, tShapes) : t("tabs.selection")),
  });
}
