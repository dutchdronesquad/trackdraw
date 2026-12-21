import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Shape } from "@/lib/types";
import { raceLineCrossings } from "@/lib/track/race-line-crossings";

function batch() {
  const positions: number[] = [],
    colors: number[] = [];
  return {
    add(color: THREE.Color, ...points: number[][]) {
      for (const p of points) {
        positions.push(...p);
        colors.push(color.r, color.g, color.b);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3)
      );
      g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      return g;
    },
  };
}

// Two draw calls for the course, independent of the number of openings.
function build(shapes: readonly Shape[]) {
  const { highlights, ticks } = raceLineCrossings(shapes);
  const fills = batch(),
    lines = batch();
  for (const { frame, slot, color } of highlights) {
    const c = new THREE.Color(color);
    const points = slot.map(({ x, y }) => [
      frame.shape.x + frame.cos * x,
      y,
      frame.shape.y + frame.sin * x,
    ]);
    for (let i = 0; i < points.length; i++) {
      lines.add(c, points[i], points[(i + 1) % points.length]);
      if (i >= 2) fills.add(c, points[0], points[i - 1], points[i]);
    }
  }
  for (const { x, y, height, top, color } of ticks) {
    const c = new THREE.Color(color);
    const step =
      (height - top) /
      Math.max(2, Math.min(32, Math.ceil((height - top) / 0.22)));
    for (let h = top; h < height - 1e-6; h += step)
      lines.add(c, [x, h, y], [x, h + step * 0.6, y]);
  }
  return { fill: fills.geometry(), outline: lines.geometry() };
}
export const PassageHighlights = memo(function PassageHighlights({
  shapes,
}: {
  shapes: readonly Shape[];
}) {
  const { fill, outline } = useMemo(() => build(shapes), [shapes]);
  useEffect(
    () => () => {
      fill.dispose();
      outline.dispose();
    },
    [fill, outline]
  );
  if (!outline.getAttribute("position").count) return null;
  return (
    <>
      <mesh geometry={fill} raycast={() => null}>
        <meshBasicMaterial
          vertexColors
          transparent
          opacity={0.2}
          depthWrite={false}
          side={THREE.DoubleSide}
          forceSinglePass
          toneMapped={false}
        />
      </mesh>
      <lineSegments geometry={outline} raycast={() => null} renderOrder={1}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.92}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
    </>
  );
});
