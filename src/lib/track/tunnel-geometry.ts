import * as THREE from "three";
import { getTunnelLayout } from "@trackdraw/schema/geometry/tunnel";
import type { TunnelShape } from "@/lib/types";

/**
 * The closed cross-section around the clear opening, extruded along the travel
 * axis. Kept in sync with the tunnel renderer in @trackdraw/viewer.
 */
export function createTunnelGeometry(
  shape: Pick<TunnelShape, "profile" | "width" | "height" | "length" | "thick">
) {
  const layout = getTunnelLayout(shape);
  const contour = new THREE.Shape(
    layout.outer.map(({ x, y }) => new THREE.Vector2(x, y))
  );
  contour.holes.push(
    new THREE.Path(
      [...layout.inner].reverse().map(({ x, y }) => new THREE.Vector2(x, y))
    )
  );
  const geometry = new THREE.ExtrudeGeometry(contour, {
    depth: layout.length,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -layout.length / 2);
  return geometry;
}
