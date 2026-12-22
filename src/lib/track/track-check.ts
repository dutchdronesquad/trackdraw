import { passageVisits } from "./passages";
import { getPolyline2DDerived } from "./polyline-derived";
import type { PolylineShape, Shape, TrackDesign } from "@/lib/types";
import { getDesignShapes } from "./design";
import { getTrackPreflightReport, type TrackPreflightIssue } from "./preflight";
import { checkPassages } from "./route-passages";
import { getObstaclePathTolerance } from "./obstacleNumbering";
import { getShapeTimingMarker } from "./timing";

export const categories = ["route", "layout", "timing", "inventory"] as const;
export type Category = (typeof categories)[number];
export type Finding = {
  id: string;
  category: Category;
  state: "issue" | "confirm" | "excluded";
  target?: Shape;
  route?: PolylineShape;
  waypoint?: number;
  distance?: number;
  passage?: import("./route-passages").PassageIssue;
  issue?: TrackPreflightIssue;
};
export function locationOf(item: Finding) {
  const shape = item.target;
  return shape?.kind === "polyline" ? shape.points[item.waypoint ?? 0] : shape;
}

export function trackCheck(
  design: TrackDesign,
  margin: number,
  baselines: ReadonlyMap<string, PolylineShape> = new Map()
) {
  const shapes = getDesignShapes(design);
  const counts = new Map<string, number>();
  const numbers = new Map<string, number>();
  for (const s of shapes) {
    const number = (counts.get(s.kind) ?? 0) + 1;
    counts.set(s.kind, number);
    numbers.set(s.id, number);
  }
  const routes = shapes.filter(
    (s): s is PolylineShape => s.kind === "polyline"
  );
  const primary = routes.find((s) => s.points.length >= 2);
  const report = getTrackPreflightReport(design);
  const rows = new Map<string, Finding>();
  const add = (item: Finding) => rows.set(item.id, item);
  const close = new Set<string>();
  for (const flag of shapes) {
    if (flag.kind === "flag" && flag.meta?.notOnRoute === true)
      add({
        id: "excluded:" + flag.id,
        state: "excluded",
        category: "layout",
        target: flag,
      });
  }
  for (const route of routes) {
    if (route.points.length < 2) continue;
    // Stacked openings preserve the hand-drawn spiral. Check both sides
    // of the actual crossing instead of forcing a straight tangent.
    for (const { point, id, slot } of passageVisits(route)) {
      const link = point.passage!;
      if (link.mode !== "opening") continue;
      const segments = getPolyline2DDerived(route).smoothSegmentPoints;
      const before =
        segments[slot - 1] ?? (route.closed ? segments.at(-1) : undefined);
      const after = segments[slot];
      const projection = (p: typeof point) =>
        ((p.x - point.x) * Math.cos(link.heading) +
          (p.y - point.y) * Math.sin(link.heading)) *
        (link.reverse ? -1 : 1);
      if (
        (before && projection(before.at(-2)!) >= -1e-6) ||
        (after && projection(after[1]) <= 1e-6)
      )
        add({
          id: "approach:" + route.id + ":" + slot,
          category: "route",
          state: "issue",
          passage: "approach",
          target: design.shapeById[id],
          route,
          waypoint: slot,
        });
    }
    const base = baselines.get(route.id) ?? route;
    const passages = checkPassages(base, route, shapes, margin);
    for (const row of passages.rows) {
      const target = row.obstacle;
      const passage =
        target.kind === "flag" && row.gap < margin
          ? "close"
          : passages.issues.get(target.id);
      if (
        passage === "side" &&
        (target.meta?.notOnRoute === true ||
          row.gap > getObstaclePathTolerance(target))
      )
        continue;
      if (!passage) continue;
      if (passage === "close") close.add(target.id);
      const id = "pass:" + target.id + ":" + passage;
      const existing = rows.get(id);
      if (existing && (existing.distance ?? Infinity) <= row.gap) continue;
      add({
        id,
        category: "route",
        state: "issue",
        passage,
        target,
        route,
        distance: Number.isFinite(row.gap) ? row.gap : undefined,
      });
    }
  }
  const hasMissing = report.issues.some((i) => i.type === "missing-route");
  const gates = shapes.filter(
    (s) => s.kind === "gate" && !getShapeTimingMarker(s)
  );
  for (const issue of report.issues) {
    const route = routes.find((r) => r.id === issue.routeId);
    if (
      issue.type === "timing" &&
      issue.timingIssueType === "missing-route" &&
      hasMissing
    )
      continue;
    if (issue.type === "off-route" || issue.type === "no-route-matches") {
      for (const id of issue.shapeIds ?? []) {
        const target = design.shapeById[id];
        if (!target || close.has(id) || rows.has("pass:" + id + ":missing"))
          continue;
        add({
          id: "layout:" + id,
          category: "layout",
          state: target.kind === "flag" ? "confirm" : "issue",
          target,
          route,
          distance: issue.distance ?? issue.distances?.[id],
          issue: { ...issue, type: "off-route", shapeIds: [id] },
        });
      }
      continue;
    }
    if (
      issue.type === "timing" &&
      issue.shapeIds?.length &&
      issue.shapeIds.length > 1
    ) {
      for (const id of issue.shapeIds) {
        add({
          id: "timing:" + issue.timingIssueType + ":" + id,
          category: "timing",
          state: "issue",
          issue,
          target: design.shapeById[id],
          route,
        });
      }
      continue;
    }
    const waypoint =
      issue.type === "route-warning" ? issue.waypointIndex : undefined;
    let target = issue.shapeIds?.length
      ? design.shapeById[issue.shapeIds[0]]
      : route;
    if (
      issue.type === "timing" &&
      issue.timingIssueType === "missing-start-finish"
    ) {
      target =
        gates.find((g) => g.id === primary?.startFinishId) ??
        (gates.length === 1 ? gates[0] : undefined);
    }
    add({
      id: issue.id,
      category: issue.category,
      state: "issue",
      issue,
      target,
      route,
      waypoint,
    });
  }
  const items = Array.from(rows.values()).sort(
    (a, b) => categories.indexOf(a.category) - categories.indexOf(b.category)
  );
  const issues = items.filter((i) => i.state === "issue");
  return {
    design,
    items,
    numbers,
    issues,
    margin,
    active: {
      route: !!primary,
      layout: shapes.some((s) => s.kind !== "polyline"),
      timing: !!report.checks.find((c) => c.category === "timing")?.active,
      inventory: !!report.checks.find((c) => c.category === "inventory")
        ?.active,
    },
  };
}
export type CheckReport = ReturnType<typeof trackCheck>;
