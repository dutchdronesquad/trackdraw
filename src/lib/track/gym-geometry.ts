import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GymShape } from "@/lib/types";
import { gymColor } from "./gym-equipment";

// One vertex-coloured mesh per item. Dimensions and rotation are object transforms.
export function createGymGeometry(shape: Pick<GymShape, "kind" | "color">) {
  const parts: THREE.BoxGeometry[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string
  ) {
    const part = new THREE.BoxGeometry(w, h, d);
    part.translate(x, y, z);
    const color = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(
      new Float32Array(part.attributes.position.count * 3),
      3
    );
    for (let i = 0; i < colors.count; i++)
      colors.setXYZ(i, color.r, color.g, color.b);
    part.setAttribute("color", colors);
    parts.push(part);
  }
  const top = gymColor(shape);
  if (shape.kind === "gymbench") {
    box(0, 0.94, 0, 1, 0.12, 0.985, top);
    box(0, 0.42, 0, 0.8, 0.24, 0.15, "#a66432");
    for (const side of [-1, 1]) {
      box(side * 0.39, 0.48, 0, 0.028, 0.8, 0.84, "#c08c4b");
      box(side * 0.39, 0.06, 0, 0.05, 0.12, 1, "#303a43");
      for (const edge of [-1, 1])
        box(side * 0.39, 0.941, edge * 0.49, 0.028, 0.118, 0.02, "#744826");
    }
  } else {
    box(0, 0.04, 0, 1, 0.08, 1, "#42312a");
    for (let i = 0; i < 5; i++) {
      const w = 1 - i * 0.022,
        d = 1 - i * 0.065,
        y = 0.16 + i * 0.16;
      box(0, y, 0, w, 0.153, d - 0.01, i % 2 ? "#cb8e4f" : "#e6b572");
      for (const side of [-1, 1])
        box(0, y, side * (d / 2 - 0.004), 0.17, 0.045, 0.008, "#52301f");
    }
    box(0, 0.92, 0, 0.93, 0.16, 0.78, top);
    box(0, 0.86, 0, 0.94, 0.018, 0.79, "#763e28");
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}
