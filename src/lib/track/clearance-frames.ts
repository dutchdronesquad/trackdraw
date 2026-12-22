import { Box3, Vector3 } from "three";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import type { Shape } from "../types";
import { getGateVisualSpec, getLadderVisualSpec } from "./elements/visual";
import {
  getPanelFrameGateLayout,
  getPanelFrameLadderLayout,
  getPvcSetGate3DParts,
} from "./render3d-layout";

// Preview coordinates, metres. Each solid is bounded in its own obstacle's
// local axes. Never fill the space between uprights with a single solid.
export function clearanceFrame(shape: Shape) {
  const parts: Box3[] = [];
  function box(
    left: number,
    right: number,
    bottom: number,
    top: number,
    depth: number,
    z = 0
  ) {
    parts.push(
      new Box3(
        new Vector3(left, bottom, z - depth / 2),
        new Vector3(right, top, z + depth / 2)
      )
    );
  }
  function posts(
    inner: number,
    left: number,
    right: number,
    bottom: number,
    top: number,
    depth: number
  ) {
    box(left, -inner, bottom, top, depth);
    box(inner, right, bottom, top, depth);
  }
  if (shape.kind === "gymbench" || shape.kind === "vaultingbox") {
    box(-shape.length / 2, shape.length / 2, 0, shape.height, shape.depth);
  } else if (shape.kind === "gate" && shape.frameProfile) {
    const f = getFrameGateLayout(shape);
    // Bound each corresponding pair of contour edges (including hexagons
    // and the 96 facets of the hoop) rather than the whole ring.
    f.inner.forEach((p, i) => {
      const j = (i + 1) % f.inner.length;
      const edges = [p, f.inner[j], f.outer[i], f.outer[j]];
      const xs = edges.map((e) => e.x),
        ys = edges.map((e) => e.y);
      box(
        Math.min(...xs),
        Math.max(...xs),
        Math.min(...ys),
        Math.max(...ys),
        f.thick
      );
    });
  } else if (shape.kind === "gate" || shape.kind === "ladder") {
    const w = shape.width / 2,
      h = shape.height;
    const gate = shape.kind === "gate" ? getGateVisualSpec(shape) : null;
    const ladder = shape.kind === "ladder" ? getLadderVisualSpec(shape) : null;
    if (shape.kind === "gate" && gate?.variant === "pvc-set") {
      const pvc = getPvcSetGate3DParts(shape, gate);
      for (const p of [
        ...pvc.tubes,
        ...pvc.sleeves,
        ...pvc.hubs.map((h) => ({ ...h, axis: null, length: 0 })),
      ]) {
        const [x, y, z] = p.center;
        const size = (axis: string) =>
          p.axis === axis ? p.length / 2 : p.radius;
        box(
          x - size("x"),
          x + size("x"),
          y - size("y"),
          y + size("y"),
          2 * size("z"),
          z
        );
      }
    } else if (shape.kind === "gate" && gate?.variant === "panel-frame") {
      const f = getPanelFrameGateLayout(shape, gate),
        r = f.frameTube;
      const depth = Math.max(f.panelDepth, 2 * (r + Math.abs(f.frameZ)));
      posts(w, f.outerLeftX - r, f.outerRightX + r, 0, f.outerTopY + r, depth);
      box(f.outerLeftX - r, f.outerRightX + r, h, f.outerTopY + r, depth);
    } else if (shape.kind === "ladder" && ladder?.variant === "panel-frame") {
      const f = getPanelFrameLadderLayout(shape, ladder),
        r = f.frameTube;
      const depth = Math.max(f.panelDepth, 2 * (r + Math.abs(f.frameZ)));
      posts(
        w,
        f.outerLeftX - r,
        f.outerRightX + r,
        f.baseY - r,
        f.baseY + f.totalH + r,
        depth
      );
      const bar = (a: number, b: number) =>
        box(
          f.outerLeftX - r,
          f.outerRightX + r,
          f.baseY + a,
          f.baseY + b,
          depth
        );
      if (f.baseY > 0) bar(-r, r);
      for (const s of f.sections)
        bar(s.hasTopPanel ? s.sectionY + f.openingH : s.barY - r, s.barY + r);
    } else {
      const t = shape.thick ?? 0.2,
        r = t / 2,
        base = shape.kind === "ladder" ? Math.max(0, shape.elevation ?? 0) : 0;
      const n = shape.kind === "ladder" ? shape.rungs : 1;
      posts(w - r, -w - r, w + r, base, base + h, t);
      for (let i = base ? 0 : 1; i <= n; i++) {
        const y = base + (h * i) / n;
        box(-w - r, w + r, y - r, y + r, t);
      }
    }
  } else return;
  const angle = (shape.rotation * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const local = (v: Vector3) => {
    const x = v.x - shape.x,
      z = v.z - shape.y;
    return new Vector3(-x * c - z * s, v.y, x * s - z * c);
  };
  const bounds = new Box3();
  for (const part of parts) bounds.union(part);
  return { parts, bounds, local };
}
