import * as THREE from "three";
import type { PolylineShape } from "@/lib/types";
import { raceLinePalette } from "./race-line-color";

// TubeGeometry spaces rings by arc length. Sample the centre, so the top
// and bottom of the same ring always have exactly the same colour.
export function colorRaceLineTube(
  tube: THREE.TubeGeometry,
  path: PolylineShape,
  heightOffset: number
) {
  const palette = raceLinePalette(path);
  if (!palette) return;
  const { path: curve, tubularSegments, radialSegments } = tube.parameters;
  const colors = new Float32Array(tube.getAttribute("position").count * 3);
  const color = new THREE.Color();
  let offset = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    color.set(palette(curve.getPointAt(i / tubularSegments).y - heightOffset));
    for (let j = 0; j <= radialSegments; j++) {
      color.toArray(colors, offset);
      offset += 3;
    }
  }
  tube.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}
