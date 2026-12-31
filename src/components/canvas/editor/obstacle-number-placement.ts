type Point = { x: number; y: number };
type Box = Point & { width: number; height: number };

export type NumberedItem = Point & {
  id: string;
  rotation: number;
  /** Outline around the item's own centre, before rotation. */
  bounds: Box;
  /** Keep this far from the centre, for example outside the rotation ring. */
  clear?: number;
  /** Selected items always keep their number. */
  keep?: boolean;
};

/** Radius of a number badge in screen pixels. */
export const NUMBER_RADIUS = 10;
const GAP = 5;
const POINT_RADIUS = 7;
const HIDDEN = 1000;
const REACH = [0, 7, 14, 22, 32];

function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length
    ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
    : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

function crosses(a: Point, b: Point, c: Point, d: Point) {
  const side = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0;
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

/** Distance from the centre of an item to its edge in the given direction. */
function edge({ bounds, rotation }: NumberedItem, angle: number) {
  const local = angle - (rotation * Math.PI) / 180;
  const x = Math.cos(local),
    y = Math.sin(local);
  return Math.min(
    x
      ? Math.max(0, (x > 0 ? bounds.x + bounds.width : bounds.x) / x)
      : Infinity,
    y
      ? Math.max(0, (y > 0 ? bounds.y + bounds.height : bounds.y) / y)
      : Infinity
  );
}

/**
 * Finds a free spot for each number, clear of the line, its waypoints and other
 * numbers. Coordinates are in stage units, the returned offsets from the item in
 * screen pixels. A number without room is left out until the plan is zoomed in.
 */
export function placeObstacleNumbers({
  items,
  lines,
  points,
  labels,
  scale,
}: {
  items: NumberedItem[];
  lines: Point[][];
  points: Point[];
  labels: Box[];
  scale: number;
}): Map<string, Point> {
  const px = (p: Point) => ({ x: p.x * scale, y: p.y * scale });
  const segments = lines.flatMap((line) => {
    // Samples closer than a few pixels do not change the outcome.
    const path: Point[] = [];
    line.forEach((point, i) => {
      const p = px(point);
      const last = path.at(-1);
      if (
        !last ||
        i === line.length - 1 ||
        Math.hypot(p.x - last.x, p.y - last.y) >= 4
      )
        path.push(p);
    });
    return path.slice(1).map((b, i) => [path[i], b] as const);
  });
  const handles = points.map(px);
  const centres = items.map(px);
  const placed: Point[] = [];
  const result = new Map<string, Point>();
  // Selecting an item must not move the numbers of the others.
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => Number(!!a.item.keep) - Number(!!b.item.keep));

  for (const { item, index } of order) {
    const centre = centres[index];
    const size = Math.max(item.bounds.width, item.bounds.height) * scale;
    const range = Math.max(size, item.clear ?? 0) + 80;
    const near = (p: Point) =>
      Math.abs(p.x - centre.x) < range && Math.abs(p.y - centre.y) < range;
    const line = segments.filter(
      ([a, b]) => segmentDistance(centre, a, b) < range
    );
    const nearHandles = handles.filter(near);
    const others = items.flatMap((_, i) =>
      i !== index && near(centres[i]) ? [i] : []
    );
    const besideLine = line.every(
      ([a, b]) => segmentDistance(centre, a, b) > 4
    );
    // Beside the item comes first, because the line runs through its front.
    const start = ((item.rotation + 180) * Math.PI) / 180;
    let best: { cost: number; offset: Point } | null = null;
    for (const [far, reach] of REACH.entries()) {
      // Farther out cannot be better any more.
      if (best && best.cost <= far * 9) break;
      for (let i = 0; i < 16; i++) {
        const turn = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        const angle = start + (turn * Math.PI) / 8;
        const radius =
          Math.max(edge(item, angle) * scale, item.clear ?? 0) +
          NUMBER_RADIUS +
          GAP +
          reach;
        const offset = {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
        };
        const p = { x: centre.x + offset.x, y: centre.y + offset.y };
        const distance = (q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
        let cost = far * 9 + i * 0.1;
        for (const other of placed)
          if (distance(other) < NUMBER_RADIUS * 2 + 2)
            cost += HIDDEN + NUMBER_RADIUS * 2 - distance(other);
        for (const box of labels) {
          const x = Math.max(
            box.x * scale,
            Math.min(p.x, (box.x + box.width) * scale)
          );
          const y = Math.max(
            box.y * scale,
            Math.min(p.y, (box.y + box.height) * scale)
          );
          if (distance({ x, y }) < NUMBER_RADIUS + 2) cost += HIDDEN;
        }
        for (const handle of nearHandles) {
          const overlap = NUMBER_RADIUS + POINT_RADIUS + 1 - distance(handle);
          if (overlap > 0) cost += 60 + overlap * 5;
        }
        if (best && cost >= best.cost) continue;
        let toLine = Infinity;
        for (const [a, b] of line)
          toLine = Math.min(toLine, segmentDistance(p, a, b));
        if (toLine < NUMBER_RADIUS + 3)
          cost += 20 + (NUMBER_RADIUS + 3 - toLine) * 4;
        // A number must read as part of its own item, on its side of the line.
        for (const other of others) {
          const q = centres[other];
          const gap =
            distance(q) -
            edge(items[other], Math.atan2(p.y - q.y, p.x - q.x)) * scale;
          if (gap < NUMBER_RADIUS + 2) cost += 60;
          else if (gap < (NUMBER_RADIUS + GAP + reach) * 1.5) cost += 30;
        }
        if (besideLine && line.some(([a, b]) => crosses(centre, p, a, b)))
          cost += 30;
        if (!best || cost < best.cost) best = { cost, offset };
      }
    }
    if (!best || (best.cost >= HIDDEN && !item.keep)) continue;
    placed.push({
      x: centre.x + best.offset.x,
      y: centre.y + best.offset.y,
    });
    result.set(item.id, best.offset);
  }
  return result;
}
