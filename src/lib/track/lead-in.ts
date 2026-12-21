import type {
  PolylinePoint as Point,
  PolylineShape,
  StartFinishShape,
  TrackDesign,
} from "../types";
import { distance2D } from "./geometry";
import { getPolyline2DDerived } from "./polyline-derived";
import { getShapeTimingMarker } from "./timing";
import { getRaceLineProfile } from "./race-line-profile";
import {
  getObstaclePathTolerance,
  projectPointOntoSegment,
} from "./obstacleNumbering";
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
  const timed = gates.find(
    (p) => getShapeTimingMarker(p.shape)?.role === "start_finish"
  );
  let gate = timed ?? gates[0];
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
      gate = timed ?? gates.find((g) => g.d > d) ?? gates[0];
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

// Use the last nonzero leg for the tangent, even with repeated closing points.
function incoming(line: PolylineShape) {
  const legs = getPolyline2DDerived(line).smoothSegmentPoints;
  const first = legs[0]?.[0];
  if (!first) return null;
  const gate = { x: first.x, y: first.y, z: first.z ?? 0 };
  for (let i = legs.length - 1; i >= 0; i--) {
    const row = legs[i];
    for (let j = row.length - 1; j > 0; j--) {
      const a = row[j],
        b = row[j - 1],
        len = distance2D(a, b);
      if (len > 1e-7)
        return {
          gate,
          tangent: { x: (a.x - b.x) / len, y: (a.y - b.y) / len },
        };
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
  const approach = incoming({ ...line, points });
  if (!approach || distance2D(start, approach.gate) < 0.001) return null;
  const join = approach.gate;
  return {
    points,
    startFinishId: gate.shape.id,
    leadIn: { padsId: pad.id, points: [start, mix(start, join, 0.5), join] },
  };
}

// Called on load or committed changes only, never on a pointer move.
// Keep legacy routes through the pads intact until the designer converts them.
export function connectStartPads(design: TrackDesign, changed?: string[]) {
  const shapes = design.shapeOrder.map((id) => design.shapeById[id]);
  if (!shapes.some((shape) => shape.kind === "startfinish")) return;
  const timed = shapes.filter(
    (shape) =>
      shape.kind === "gate" &&
      getShapeTimingMarker(shape)?.role === "start_finish"
  );
  for (const line of shapes) {
    if (
      line.kind !== "polyline" ||
      !line.closed ||
      line.locked ||
      line.leadIn === null
    )
      continue;
    if (line.leadIn && line.startFinishId) {
      const gate = design.shapeById[line.startFinishId];
      const pad = design.shapeById[line.leadIn.padsId ?? ""];
      const points = line.leadIn.points;
      const first = line.points[0];
      if (
        gate?.kind === "gate" &&
        pad?.kind === "startfinish" &&
        first &&
        (timed.length === 0 || timed.includes(gate)) &&
        distance2D(first, gate) <= getObstaclePathTolerance(gate)
      ) {
        // Keep the generated middle handle centred until someone drags it.
        const end = points.at(-1)!;
        const join =
          !changed || changed.includes(line.id)
            ? (incoming(line)?.gate ?? end)
            : end;
        if (
          distance2D(points[0], pad) > 0 ||
          distance2D(end, join) > 0 ||
          end.z !== join.z
        ) {
          const auto =
            points.length === 3 &&
            distance2D(points[1], mix(points[0], end, 0.5)) < 1e-6;
          points[0] = { x: pad.x, y: pad.y, z: 0 };
          points[points.length - 1] = join;
          if (auto) {
            const height = points[1].z;
            points[1] = mix(points[0], join, 0.5);
            if (height !== (end.z ?? 0) / 2) points[1].z = height;
          }
        }
        continue;
      }
      delete line.leadIn;
      delete line.startFinishId;
    }
    if (!timed.length) continue;
    const offer = startGateOffer(design, line);
    if (
      !offer ||
      offer.throughPads ||
      !timed.some((g) => g.id === offer.gate.shape.id)
    )
      continue;
    const patch = withLeadIn(line, offer);
    if (patch) Object.assign(line, patch);
  }
}

// Cubic Hermite legs with a shared tangent at each handle. A smoothstep
// height profile avoids a sudden climb at the pads or a step at the join.
export function getLeadIn(line: PolylineShape) {
  const controls = line.leadIn?.points;
  if (!line.closed || !controls || controls.length < 2) return null;
  const approach = incoming(line);
  if (!approach) return null;
  const { gate, tangent } = approach;
  const join = gate;
  const points = [...controls.slice(0, -1), join];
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
      samples.push(p);
    }
  }
  return { samples, length, points, gate, join };
}
