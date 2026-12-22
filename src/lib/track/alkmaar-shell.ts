import * as THREE from "three";
import { alkmaarDimensions, pillarOffset } from "./alkmaar";
import type { structure } from "./hall-structure";

// Approximate plan in metres, with the ridge along X. Each turn ends at a
// point between two diagonal walls. The two longer walls carry the stands.
export const perimeter: THREE.Vector2Tuple[] = [
  [-27, -39],
  [27, -39],
  [42, -32],
  [60, 0],
  [42, 32],
  [27, 39],
  [-27, 39],
  [-42, 32],
  [-60, 0],
  [-42, -32],
];
export const wallSegments = perimeter.map(([x, z], i) => {
  const [endX, endZ] = perimeter[(i + 1) % perimeter.length];
  const dx = endX - x,
    dz = endZ - z;
  const length = Math.hypot(dx, dz);
  const nx = -dz / length,
    nz = dx / length;
  return {
    length,
    stands: dz === 0,
    clock: Math.abs(dz) === 32 && dx > 0,
    centerX: x + dx / 2,
    centerZ: z + dz / 2,
    yaw: Math.atan2(nx, nz),
    clearance: (px: number, pz: number) => (px - x) * nx + (pz - z) * nz,
  };
});

export function alkmaarFloor(opening?: THREE.Path) {
  const shape = new THREE.Shape(
    perimeter.map(([x, z]) => new THREE.Vector2(x, -z))
  );
  if (opening) shape.holes.push(opening);
  const geometry = new THREE.ShapeGeometry(shape);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / 120 + 0.5, position.getY(i) / 78 + 0.5);
  return geometry;
}

type Point = THREE.Vector3Tuple;
// Published clear height at the ridge. Eave and fold heights are estimates.
export const ridgeHeight = alkmaarDimensions.ceilingHeight;
export const roofHeight = (z: number) => ridgeHeight - Math.abs(z) * 0.11;
export const eave = 7.25;

// A pitched central lantern and two fans of folded steel roof panels.
// Valleys sit between the ridges radiating from each column. The outer
// skirt ends at the same vertices as the walls and the floor.
export function roofPanels(
  { beam }: ReturnType<typeof structure>,
  full: boolean
) {
  const vertices: number[] = [],
    colors: number[] = [];
  // Store projected triangles once for the camera cutaway. Height varies
  // across a single bend, especially beneath the folds in the roof.
  const facets: Array<(x: number, z: number) => number | undefined> = [];
  function face(a: Point, b: Point, c: Point, color: number, outer = 0xdde1e6) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      ex = c[0] - a[0],
      ez = c[2] - a[2];
    const det = dx * ez - ex * dz;
    facets.push((x, z) => {
      const u = ((x - a[0]) * ez - (z - a[2]) * ex) / det;
      const v = ((z - a[2]) * dx - (x - a[0]) * dz) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001)
        return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
    });
    const outside = det < 0 ? [a, b, c] : [a, c, b];
    const tint = new THREE.Color(color);
    for (const p of [...outside].reverse()) {
      vertices.push(...p);
      colors.push(tint.r, tint.g, tint.b);
    }
    const skin = new THREE.Color(outer);
    for (const [x, y, z] of outside) {
      vertices.push(x, y + 0.24, z);
      colors.push(skin.r, skin.g, skin.b);
    }
  }
  function quad(a: Point, b: Point, c: Point, d: Point, color: number) {
    face(a, b, c, color, 0xbecdd5);
    face(a, c, d, color, 0xbecdd5);
  }
  const mix = (a: Point, b: Point, t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const ridge = pillarOffset;
  const innerTip = 4;
  const tipHeight = roofHeight(32);
  for (const side of [-1, 1]) {
    const at = (x: number, z: number): Point => [x, roofHeight(z), side * z];
    const lip = (x: number): Point => [x, eave, side * 39];
    const left = at(-ridge, 0),
      right = at(ridge, 0);
    const innerLeft = at(-innerTip, 32),
      innerRight = at(innerTip, 32);
    const l = mix(left, innerLeft, 13 / 32),
      r = mix(right, innerRight, 13 / 32);
    quad(left, right, r, l, 0xadb9cd);
    face(l, r, innerRight, 0x817e79, 0xdbdfe3);
    face(l, innerRight, innerLeft, 0x817e79, 0xe6e8ed);
    face(innerLeft, innerRight, lip(27), 0x554f50, 0x6799ba);
    face(innerLeft, lip(27), lip(-27), 0x595557, 0x6799ba);
    if (full)
      for (let z = 13; z < 32; z += 0.36) {
        const x = ridge - ((ridge - innerTip) * z) / 32;
        beam(0xa19995, at(-x, z), at(x, z), 0.075, 0.13);
      }
    for (const end of [-1, 1]) {
      const peak: Point = [end * ridge, ridgeHeight, 0];
      const inner = at(end * innerTip, 32);
      const outer: Point = [end * 41, tipHeight, side * 30];
      const nose: Point = [end * 58, tipHeight, 0];
      const corner: Point = [end * 42, eave, side * 32];
      const tip: Point = [end * 60, eave, 0];
      const shoulder: Point = [end * 24, 8.18, side * 18];
      const valley: Point = [end * 41, 8.14, side * 10];
      function wing(a: Point, v: Point, b: Point) {
        face(peak, a, v, 0x837d76, 0xf1f3f5);
        face(peak, v, b, 0x666163, 0xc0c7d1);
        beam(0x802d32, peak, a, 0.23, 0.47);
        beam(0x8e8883, peak, v, 0.18, 0.25);
        if (full)
          for (let j = 1; j < 24; j++) {
            const t = j / 24;
            beam(0xa19890, mix(peak, a, t), mix(peak, v, t), 0.07, 0.1);
            beam(0x928981, mix(peak, v, t), mix(peak, b, t), 0.07, 0.1);
          }
      }
      wing(inner, shoulder, outer);
      wing(outer, valley, nose);
      if (side === 1) beam(0x802d32, peak, nose, 0.23, 0.47);
      face(inner, lip(end * 27), shoulder, 0x635f5f, 0x6799ba);
      face(shoulder, lip(end * 27), corner, 0x575556, 0x6799ba);
      face(shoulder, corner, outer, 0x655e5a, 0x6799ba);
      face(outer, corner, valley, 0x554e4d, 0x6799ba);
      face(corner, tip, valley, 0x686361, 0x6799ba);
      face(valley, tip, nose, 0x595557, 0x6799ba);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3)
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,

      toneMapped: false,
    })
  );
  mesh.name = "Folded roof";
  return {
    mesh,
    heightAt(x: number, z: number) {
      for (const facet of facets) {
        const height = facet(x, z);
        if (height !== undefined) return height;
      }
      return eave;
    },
  };
}
