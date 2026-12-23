import type { Vector3 } from "three";
import { isPassageTarget } from "./passages";
import type { Shape } from "../types";

export type LapMark = { shape: Shape; at: number; number: number };

/**
 * Where a lap passes each obstacle, in flying order and as a fraction of the
 * lap. An obstacle that the line visits twice gets a mark for every visit.
 */
export function lapMarks(
  race: { length: number; closed: boolean; point: (d: number) => Vector3 },
  shapes: readonly Shape[]
): LapMark[] {
  const steps = Math.min(2400, Math.max(240, Math.ceil(race.length * 3)));
  const path = Array.from({ length: steps + 1 }, (_, i) =>
    race.point((i / steps) * race.length)
  );
  const marks = shapes.flatMap((shape) => {
    if (
      !isPassageTarget(shape) &&
      shape.kind !== "tunnel" &&
      shape.kind !== "startfinish"
    )
      return [];
    // Flags are flown around, everything else is flown through.
    const reach = shape.kind === "flag" ? 3.5 : Math.max(1.2, shape.width / 2);
    const visits: { at: number; distance: number }[] = [];
    let near = false;
    path.forEach((p, i) => {
      const distance = Math.hypot(p.x - shape.x, p.z - shape.y);
      if (distance > reach) {
        near = false;
        return;
      }
      const at = i / steps;
      const last = visits[visits.length - 1];
      if (!near) visits.push({ at, distance });
      else if (distance < last.distance) Object.assign(last, { at, distance });
      near = true;
    });
    // One pass over the start line shows up at both ends of a closed lap.
    if (
      race.closed &&
      visits.length > 1 &&
      visits[0].at < 0.02 &&
      visits[visits.length - 1].at > 0.98
    )
      visits.pop();
    return visits.map(({ at }) => ({ shape, at, number: 0 }));
  });
  marks.sort((a, b) => a.at - b.at);
  const seen = new Map<string, number>();
  for (const mark of marks) {
    mark.number = (seen.get(mark.shape.kind) ?? 0) + 1;
    seen.set(mark.shape.kind, mark.number);
  }
  // A kind that appears once needs no number.
  for (const mark of marks)
    if (seen.get(mark.shape.kind) === 1) mark.number = 0;
  return marks;
}
