import type { PolylinePoint as Point } from "../types";

export function hasPassage(p: Point) {
  return !!p.passage;
}

// Keep the authored curve away from the opening. The first samples on
// either side lie on its normal. Smoothly fade out before the next point.
export function alignPassages(points: Point[], segments: Point[][]) {
  for (let i = 0; i < segments.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    if (!a.passage && !b.passage) continue;
    const row = segments[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0));
    if (row.length === 2) {
      for (let k = 1; k < 12; k++) {
        const t = k / 12;
        row.splice(k, 0, {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: (a.z ?? 0) * (1 - t) + (b.z ?? 0) * t,
        });
      }
    }
    align(row, a, 1, length);
    align(row, b, -1, length);
  }
  return segments;
}
function align(row: Point[], anchor: Point, sign: number, length: number) {
  const link = anchor.passage;
  if (!link || !length) return;
  const { heading, pitch, reverse } = link;
  const axis = sign * (reverse ? -1 : 1);
  const x = Math.cos(heading) * Math.cos(pitch) * axis,
    y = Math.sin(heading) * Math.cos(pitch) * axis,
    z = Math.sin(pitch) * axis;
  const end = row.length - 1;
  const extent = Math.max(2, Math.min(end / 2, (4 / length) * end));
  for (let k = 1; k < extent; k++) {
    const i = sign === 1 ? k : end - k;
    const q = row[i],
      d = (Math.min(length, 8) * k) / end;
    const t = (k - 1) / (extent - 1),
      blend = t * t * (3 - 2 * t);
    const px = anchor.x + x * d,
      py = anchor.y + y * d,
      pz = Math.max(0, (anchor.z ?? 0) + z * d);
    row[i] = {
      x: px + (q.x - px) * blend,
      y: py + (q.y - py) * blend,
      z: pz + ((q.z ?? 0) - pz) * blend,
    };
  }
}
