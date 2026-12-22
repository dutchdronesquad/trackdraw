import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SITE_FENCE_DEPTH } from "./site-fence";
let panel: THREE.BufferGeometry | undefined;
export function siteFenceGeometry() {
  if (panel) return panel;
  // One mesh regardless of panel length. Scale along X and Y in metres.
  const parts: THREE.BoxGeometry[] = [];
  for (const x of [-0.485, 0, 0.485])
    parts.push(
      new THREE.BoxGeometry(0.03, 1, SITE_FENCE_DEPTH).translate(x, 0.5, 0)
    );
  for (const y of [0.24, 0.76])
    parts.push(new THREE.BoxGeometry(1, 0.085, 0.064).translate(0, y, 0));
  panel = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return panel;
}
