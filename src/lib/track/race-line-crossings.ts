import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import type {
  Shape,
  PolylineShape,
  PolylinePoint as Point,
  GateShape,
  LadderShape,
} from "../types";
import { getGateVisualSpec, getLadderVisualSpec } from "./elements/visual";
import {
  getLadderRenderedHeight,
  getPvcSetGate3DParts,
} from "./render3d-layout";
import {
  POLYLINE_3D_HEIGHT_OFFSET as offset,
  DEFAULT_POLYLINE_STROKE_WIDTH,
} from "./constants";
import { openings } from "./passages";
import { getPolyline2DDerived } from "./polyline-derived";
import { raceLinePalette } from "./race-line-color";

type XY = { x: number; y: number };
type Frame = {
  shape: GateShape | LadderShape;
  top: number;
  slots: XY[][];
  cos: number;
  sin: number;
};
function rectangle(width: number, bottom: number, height: number) {
  const x = width / 2,
    y = bottom + height;
  return [
    { x: -x, y: bottom },
    { x, y: bottom },
    { x, y },
    { x: -x, y },
  ];
}
function frameLayout(shape: GateShape | LadderShape) {
  if (shape.kind === "ladder") {
    const visual = getLadderVisualSpec(shape);
    return {
      top:
        (shape.elevation ?? 0) +
        getLadderRenderedHeight(
          shape,
          visual?.variant === "panel-frame" ? visual : null
        ),
      width: shape.width,
      slots: openings(shape).map((s) =>
        rectangle(shape.width, s.bottom, s.height)
      ),
    };
  }
  if (shape.frameProfile) {
    const layout = getFrameGateLayout(shape);
    return {
      top: layout.topY,
      width: layout.outerWidth,
      slots: [layout.inner],
    };
  }
  const visual = getGateVisualSpec(shape);
  if (visual.variant === "pvc-set") {
    const { opening, topY } = getPvcSetGate3DParts(shape, visual);
    return {
      top: topY,
      width: shape.width,
      slots: [
        rectangle(
          opening.width,
          opening.center[1] - opening.height / 2,
          opening.height
        ),
      ],
    };
  }
  return {
    top:
      shape.height +
      (visual.variant === "panel-frame" ? visual.panels.top.heightMeters : 0),
    width: shape.width,
    slots: [rectangle(shape.width, 0, shape.height)],
  };
}
// Opening profiles are convex, counter-clockwise in the local vertical plane.
function inside(slot: XY[], x: number, h: number) {
  return slot.every((p, i) => {
    const q = slot[(i + 1) % slot.length];
    return (q.x - p.x) * (h - p.y) > (q.y - p.y) * (x - p.x);
  });
}
type Route = {
  line: PolylineShape;
  points: Point[];
  color: (z: number) => string;
};
type Section = { route: Route; index: number };
type Edge = {
  a: Point;
  b: Point;
  left: number;
  right: number;
  low: number;
  high: number;
  source: Section | Frame;
};
function edge(a: Point, b: Point, source: Section | Frame): Edge {
  return {
    a,
    b,
    left: Math.min(a.x, b.x),
    right: Math.max(a.x, b.x),
    low: Math.min(a.y, b.y),
    high: Math.max(a.y, b.y),
    source,
  };
}
const cache = new WeakMap<Shape, Edge[]>();
function edges(shape: Shape) {
  const cached = cache.get(shape);
  if (cached) return cached;
  const result: Edge[] = [];
  if (shape.kind === "polyline") {
    const points: Point[] = [];
    const route = { line: shape, points, color: raceLinePalette(shape) };
    for (const segment of getPolyline2DDerived(shape).smoothSegmentPoints) {
      if (!points.length && segment.length) points.push(segment[0]);
      for (let i = 1; i < segment.length; i++) {
        result.push(
          edge(segment[i - 1], segment[i], { route, index: points.length - 1 })
        );
        points.push(segment[i]);
      }
    }
  } else if (shape.kind === "gate" || shape.kind === "ladder") {
    const { width, slots, top } = frameLayout(shape);
    const angle = (shape.rotation * Math.PI) / 180,
      cos = Math.cos(angle),
      sin = Math.sin(angle);
    const dx = (width * cos) / 2,
      dy = (width * sin) / 2;
    result.push(
      edge(
        { x: shape.x - dx, y: shape.y - dy },
        { x: shape.x + dx, y: shape.y + dy },
        { shape, cos, sin, slots, top }
      )
    );
  }
  cache.set(shape, result);
  return result;
}
type Hit = XY & { height: number; color: string };
export type Bridge = Hit & Section & { span: number };
type Highlight = { frame: Frame; slot: XY[]; color: string };
type Tick = Hit & { top: number };
function height(e: Edge, t: number) {
  return offset + (e.a.z ?? 0) * (1 - t) + (e.b.z ?? 0) * t;
}
function width(s: Section) {
  return s.route.line.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH;
}

// Each sampled edge owns its start. Include the last point of an open
// line as well, since the route can finish on a linked gate.
function intersection(first: Edge, second: Edge) {
  const a = "route" in first.source ? first : second;
  const b = a === first ? second : first;
  const line = a.source,
    other = b.source;
  if (!("route" in line)) return;
  if (
    "route" in other &&
    line.route === other.route &&
    Math.abs(line.index - other.index) <= 1
  )
    return;
  const dx = a.b.x - a.a.x,
    dy = a.b.y - a.a.y,
    ex = b.b.x - b.a.x,
    ey = b.b.y - b.a.y;
  const det = dx * ey - dy * ex;
  if (Math.abs(det) < 1e-10) return;
  const x = b.a.x - a.a.x,
    y = b.a.y - a.a.y;
  const t = (x * ey - y * ex) / det,
    u = (x * dy - y * dx) / det;
  if (t < -1e-8 || t > 1 + 1e-8 || u < -1e-8 || u >= 1 - 1e-8) return;
  if (
    t >= 1 - 1e-8 &&
    (line.route.line.closed || line.index !== line.route.points.length - 2)
  )
    return;
  const h = height(a, t),
    k = "route" in other ? height(b, u) : other.top;
  const upper = "route" in other && k > h ? other : line;
  const z = upper === line ? h : k;
  const hit = {
    x: a.a.x + t * dx,
    y: a.a.y + t * dy,
    height: z,
    color: upper.route.color(z - offset),
  };

  return {
    hit,
    other,
    line,
    upper,

    difference: h - k,
    sine: Math.abs(det) / (Math.hypot(dx, dy) * Math.hypot(ex, ey)),
  };
}

// Millimetre precision merges coincident bars in a stack despite rotation noise.
function location(p: XY) {
  return Math.round(p.x * 1000) + "," + Math.round(p.y * 1000);
}

export function raceLineCrossings(shapes: readonly Shape[]) {
  const bridges: Bridge[] = [],
    ticks: Tick[] = [];
  const highlights = new Map<XY[], Highlight>();
  const bars = new Map<string, number>();
  if (shapes.some((s) => s.kind === "polyline")) {
    // Sweep along X to avoid comparing every pair of samples.
    const sorted = shapes.flatMap(edges).sort((a, b) => a.left - b.left);
    for (let i = 0; i < sorted.length; i++) {
      const first = sorted[i];
      for (
        let j = i + 1;
        j < sorted.length && sorted[j].left <= first.right + 1e-8;
        j++
      ) {
        const second = sorted[j];
        if (first.low > second.high + 1e-8 || second.low > first.high + 1e-8)
          continue;

        const cross = intersection(first, second);
        if (!cross) continue;
        const { hit, other, line, upper, sine } = cross;
        const h = hit.height;
        if (!("route" in other)) {
          const lateral =
            (hit.x - other.shape.x) * other.cos +
            (hit.y - other.shape.y) * other.sin;
          const slot = other.slots.find((s) => inside(s, lateral, h));
          if (slot && !highlights.has(slot))
            highlights.set(slot, { slot, frame: other, color: hit.color });

          const key = location(hit);
          bars.set(key, Math.max(other.top, bars.get(key) ?? 0));
          if (h <= other.top + 1e-6) continue;
          if (other.shape.kind === "gate")
            ticks.push({ ...hit, top: other.top });
        } else if (Math.abs(cross.difference) < 1e-6) continue;
        const lowerWidth =
          "route" in other ? width(upper === line ? other : line) : 0.4;

        bridges.push({
          ...hit,
          ...upper,
          span: Math.min(
            2,
            (lowerWidth / 2 + width(upper)) / Math.max(0.15, sine)
          ),
        });
      }
    }
  }
  // The top bar wins even when a lower gate or another line is underneath.
  return {
    bridges: bridges
      .filter((b) => b.height > (bars.get(location(b)) ?? -Infinity) + 1e-6)
      .sort((a, b) => a.height - b.height),
    ticks: ticks.filter((t) => t.top === bars.get(location(t))),
    highlights: [...highlights.values()],
  };
}
