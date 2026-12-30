type Point = { x: number; y: number };
export type Label = Point & {
  id: string;
  number: number;
  anchor: Point;
  active: boolean;
  direction?: number;
};
type Exclusion = Point & { radius: number };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Positions are in stage units. Keep the clearance around handles and badges
// constant in CSS pixels, even as the user pinches.
export function placeObstacleLabels(
  labels: Label[],
  reserved: Exclusion[],
  scale: number,
  focus?: Point | null,
  available: (point: Point) => boolean = () => true,
  direction?: number
) {
  const occupied = [
    ...reserved,
    ...labels.map((l) => ({ ...l.anchor, radius: 7 })),
  ];
  const result: Label[] = [];
  let current = focus
    ? labels.reduce<Label | undefined>((best, label) => {
        const d = distance(label.anchor, focus);
        return d * scale <= 20 && (!best || d < distance(best.anchor, focus))
          ? label
          : best;
      }, undefined)
    : undefined;
  current = labels.find((l) => l.active) ?? current;
  for (const label of current
    ? [current, ...labels.filter((l) => l !== current)]
    : labels) {
    const { anchor } = label;
    const angle = Math.atan2(label.y - anchor.y, label.x - anchor.x);
    const radius = Math.max(20, distance(label, anchor) * scale);
    // Prefer the usual side. Only the current obstacle may reach farther
    // out, so neighbouring numbers cannot drift to a different gate.
    const active = label === current;
    search: for (const r of active
      ? [radius, radius + 9, radius + 16]
      : [radius, radius + 9]) {
      for (let i = 0; i < 16; i++) {
        const a = angle + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 8;
        const point = {
          x: anchor.x + (Math.cos(a) * r) / scale,
          y: anchor.y + (Math.sin(a) * r) / scale,
        };
        const heading = active ? direction : undefined;
        const footprint =
          heading === undefined
            ? [point]
            : [
                { ...point, x: point.x - 8 / scale },
                point,
                { ...point, x: point.x + 8 / scale },
              ];
        if (
          !footprint.every(
            (p) =>
              available(p) &&
              !occupied.some((o) => distance(p, o) * scale < o.radius + 12)
          )
        )
          continue;
        for (const p of footprint) occupied.push({ ...p, radius: 12 });
        result.push({ ...label, ...point, active, direction: heading });
        break search;
      }
    }
  }
  return result;
}
