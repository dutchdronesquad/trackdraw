import * as THREE from "three";
import type { PlantShape } from "@/lib/types";

// Unit-sized faceted profiles with baked shading. Both Studio and export
// apply the measured dimensions as a transform, independent of scenery LOD.
const cache = new Map<PlantShape["kind"], THREE.BufferGeometry>();
export function plantGeometry(kind: PlantShape["kind"]) {
  const cached = cache.get(kind);
  if (cached) return cached;
  const positions: number[] = [],
    colors: number[] = [];
  const tree = kind === "tree";
  const outline = tree
    ? Array.from({ length: 12 }, (_, i) => [
        Math.cos((i * Math.PI) / 6),
        Math.sin((i * Math.PI) / 6),
      ])
    : [
        [-0.88, -1],
        [0.88, -1],
        [1, -0.72],
        [1, 0.72],
        [0.88, 1],
        [-0.88, 1],
        [-1, 0.72],
        [-1, -0.72],
      ];
  function profile(levels: [number, number][], wood = false, dx = 0, dz = 0) {
    for (let j = 1; j < levels.length; j++) {
      for (let i = 0; i < outline.length; i++) {
        const next = (i + 1) % outline.length;
        const shade = 0.77 + 0.08 * ((i * 7 + j * 3) % 4);
        function vertex(level: number, index: number) {
          const [x, z] = outline[index];
          const [y, r] = levels[level];
          positions.push(dx + x * r, y, dz + z * r);
          if (wood) colors.push(1.35 * shade, 0.32 * shade, 0.2 * shade);
          else {
            const v = shade * (0.64 + 0.47 * y);
            colors.push(v, v, v * 0.92);
          }
        }
        if (levels[j - 1][1]) {
          vertex(j - 1, i);
          vertex(j, i);
          vertex(j - 1, next);
        }
        if (levels[j][1]) {
          vertex(j - 1, next);
          vertex(j, i);
          vertex(j, next);
        }
      }
    }
  }
  if (tree) {
    profile(
      [
        [0, 0.055],
        [0.48, 0.038],
      ],
      true
    );
    // Overlapping lobes keep a readable crown while preserving the exact canopy span.
    profile([
      [0.39, 0],
      [0.57, 0.31],
      [0.78, 0.34],
      [0.94, 0.21],
      [1, 0],
    ]);
    for (const [x, z, base] of [
      [-0.19, 0, 0.32],
      [0.19, 0, 0.29],
      [0, 0.19, 0.34],
      [0, -0.19, 0.36],
    ]) {
      profile(
        [
          [base, 0],
          [base + 0.1, 0.24],
          [base + 0.26, 0.31],
          [base + 0.43, 0.23],
          [base + 0.49, 0],
        ],
        false,
        x,
        z
      );
    }
  } else
    profile([
      [0, 0.46],
      [0.12, 0.5],
      [0.88, 0.5],
      [1, 0.43],
      [1, 0],
    ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  cache.set(kind, geometry);
  return geometry;
}
