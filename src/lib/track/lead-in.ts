import type {
  PolylinePoint as Point,
  PolylineShape,
  Shape,
  StartFinishShape,
  TrackDesign,
} from "../types";
import { distance2D } from "./geometry";
import { getPolyline2DDerived } from "./polyline-derived";
import { getShapeTimingMarker } from "./timing";
import { getRaceLineProfile } from "./race-line-profile";
import { projectPointOntoSegment } from "./obstacleNumbering";
import { splitFlow } from "./flow-segment";

function mix(a: Point, b: Point, t: number) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: (a.z ?? 0) + ((b.z ?? 0) - (a.z ?? 0)) * t,
  };
}

export function startGateOffer(
  design: TrackDesign,
  line: PolylineShape,
  profile?: ReturnType<typeof getRaceLineProfile>
) {
  if (!line.closed || line.locked || line.leadIn || line.points.length < 3)
    return null;
  const pads = design.shapeOrder
    .map((id) => design.shapeById[id])
    .filter((s): s is StartFinishShape => s.kind === "startfinish");
  if (!pads.length) return null;
  const { samples, passages, length } =
    profile ?? getRaceLineProfile(design, line);
  const gates = passages.filter((p) => p.shape.kind === "gate");
  if (!gates.length || !length) return null;
  // Old routes may run through the pads. Otherwise prefer the timing gate,
  // falling back to the first gate on the authored lap.
  let gate =
    gates.find((p) => getShapeTimingMarker(p.shape)?.role === "start_finish") ??
    gates[0];
  let pad = pads.reduce((a, b) =>
    distance2D(a, gate.shape) <= distance2D(b, gate.shape) ? a : b
  );
  let nearest = Infinity;
  for (const p of pads) {
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i];
      const { distance, progress } = projectPointOntoSegment(p, a, b);
      if (distance >= nearest || distance > Math.max(0.5, p.width / 2))
        continue;
      nearest = distance;
      pad = p;
      const d = a.d + progress * (b.d - a.d);
      gate = gates.find((g) => g.d > d) ?? gates[0];
    }
  }
  return { pad, gate, throughPads: Number.isFinite(nearest) };
}

type Offer = NonNullable<ReturnType<typeof startGateOffer>>;

// The seam belongs to the gate. Rotate the existing legs, retaining their
// authored curvature, and split a leg only for a gate between waypoints.
function lapPoints(line: PolylineShape, { gate, pad, throughPads }: Offer) {
  const segments = getPolyline2DDerived(line).smoothSegmentPoints;
  let d = 0,
    index = 0;
  let crossing: Point = line.points[0];
  outer: for (const [i, row] of segments.entries()) {
    for (let j = 1; j < row.length; j++) {
      const a = row[j - 1],
        b = row[j];
      const step = Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
      if (d + step >= gate.d - 1e-7) {
        crossing = mix(a, b, step ? Math.max(0, (gate.d - d) / step) : 0);
        index = i;
        break outer;
      }
      d += step;
    }
  }
  const points = line.points.slice();
  const next = (index + 1) % points.length;
  if (
    distance2D(points[next], crossing) < 0.05 &&
    distance2D(points[next], crossing) < distance2D(points[index], crossing)
  )
    index = next;
  else if (distance2D(points[index], crossing) >= 0.05) {
    points[index] = { ...points[index] };
    points.splice(index + 1, 0, splitFlow(points, index + 1, crossing));
    index++;
  }
  const lap = [...points.slice(index), ...points.slice(0, index)];
  if (!throughPads) return lap;
  const kept = lap.filter(
    (p, i) => !i || distance2D(p, pad) > Math.max(0.5, pad.width / 2)
  );
  if (kept.length < 3) return null;
  const indices = new Map(lap.map((p, i) => [p, i]));
  return kept.map((p, i) => {
    if (
      !p.flow ||
      lap[(indices.get(p)! + 1) % lap.length] === kept[(i + 1) % kept.length]
    )
      return p;
    const updated = { ...p };
    delete updated.flow;
    return updated;
  });
}

// Walk back from the gate along the rendered lap, skipping repeated closing
// points. The approach is shared by the dashed branch and the camera.
function incoming(
  line: PolylineShape,
  offset = line.leadIn?.joinBeforeGate ?? 0
) {
  const { smoothSegmentPoints: legs, totalLength2D } =
    getPolyline2DDerived(line);
  const gate = legs[0]?.[0];
  if (!gate) return null;
  const maxOffset = totalLength2D / 4;
  let remaining = Math.min(maxOffset, Math.max(0, offset));
  const approach = [gate];
  for (let i = legs.length - 1; i >= 0; i--) {
    const row = legs[i];
    for (let j = row.length - 1; j > 0; j--) {
      const a = row[j],
        b = row[j - 1],
        len = distance2D(a, b);
      if (len < 1e-7) continue;
      if (len >= remaining)
        return {
          gate,
          maxOffset,
          approach: remaining === 0 ? [] : approach.reverse(),
          join: remaining === 0 ? gate : mix(a, b, remaining / len),
          tangent: { x: (a.x - b.x) / len, y: (a.y - b.y) / len },
        };
      approach.push(b);
      remaining -= len;
    }
  }
  return null;
}

export function withLeadIn(
  line: PolylineShape,
  offer: Offer
): Partial<PolylineShape> | null {
  const points = lapPoints(line, offer);
  if (!points) return null;
  const { pad, gate } = offer;
  const start = { x: pad.x, y: pad.y, z: 0 };
  const approach = incoming({ ...line, points }, 0);
  if (!approach || distance2D(start, approach.gate) < 0.001) return null;
  const { join } = approach;
  return {
    points,
    startFinishId: gate.shape.id,
    leadIn: { padsId: pad.id, points: [start, mix(start, join, 0.5), join] },
  };
}

export function setLeadInOffset(line: PolylineShape, offset: number) {
  const approach = incoming(line, offset);
  if (!line.leadIn || !approach) return;
  const points = [...line.leadIn.points.slice(0, -1), approach.join];
  return {
    ...line.leadIn,
    points,
    joinBeforeGate:
      Math.min(approach.maxOffset, Math.max(0, offset)) || undefined,
  };
}

// Commit the derived endpoint for JSON consumers too. Live dragging only
// needs the computed join and leaves the saved controls alone.
export function syncLeadInJoin(line: Shape | undefined) {
  if (line?.kind !== "polyline" || !line.leadIn) return;
  const points = line.leadIn.points;
  const approach = incoming(line);
  if (approach) points[points.length - 1] = approach.join;
}

// Cubic Hermite legs with a shared tangent at each handle. A smoothstep
// height profile avoids a sudden climb at the pads or a step at the join.
export function getLeadIn(line: PolylineShape) {
  const controls = line.leadIn?.points;
  if (!line.closed || !controls || controls.length < 2) return null;
  const approach = incoming(line);
  if (!approach) return null;
  const { gate, join, tangent } = approach;
  const points = [...controls.slice(0, -1), join];
  const midpoints: Point[] = [];
  const samples: Point[] = [points[0]];
  const slopes = points.map((p, i) => {
    const a = points[i - 1] ?? p,
      b = points[i + 1] ?? p;
    const len = distance2D(a, b) || 1;
    return i === points.length - 1
      ? tangent
      : { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  });
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      span = distance2D(a, b);
    for (let k = 1; k <= 32; k++) {
      const t = k / 32;
      const p = mix(a, b, t * t * (3 - 2 * t));
      for (const axis of ["x", "y"] as const)
        p[axis] +=
          span *
          t *
          (1 - t) *
          ((1 - t) * slopes[i - 1][axis] - t * slopes[i][axis]);
      const prev = samples.at(-1)!;
      length += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - (prev.z ?? 0));
      if (t === 0.5) midpoints.push(p);
      samples.push(p);
    }
  }
  // The trip to gate one includes the shared stretch after the join.
  let distanceToGate = length;
  let previous: Point = join;
  for (const p of approach.approach) {
    distanceToGate += Math.hypot(
      p.x - previous.x,
      p.y - previous.y,
      (p.z ?? 0) - (previous.z ?? 0)
    );
    previous = p;
  }
  return {
    maxOffset: approach.maxOffset,
    distanceToGate,
    samples,
    midpoints,
    length,
    points,
    gate,
    join,
    approach: approach.approach,
  };
}
