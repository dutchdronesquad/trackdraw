import * as THREE from "three";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import type { GateShape } from "@/lib/types";

/** A solid border around the exact clear opening; both faces share one contour. */
export function createFrameGateGeometry(shape: GateShape) {
  const layout = getFrameGateLayout(shape);
  const contour = new THREE.Shape(
    layout.outer.map(({ x, y }) => new THREE.Vector2(x, y))
  );
  contour.holes.push(
    new THREE.Path(
      [...layout.inner].reverse().map(({ x, y }) => new THREE.Vector2(x, y))
    )
  );
  const geometry = new THREE.ExtrudeGeometry(contour, {
    depth: layout.thick,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.translate(0, 0, -layout.thick / 2);
  return geometry;
}
