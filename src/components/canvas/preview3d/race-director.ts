import { lapWork } from "@/lib/track/race-planning";
import {
  Box3,
  MathUtils,
  Vector3,
  PerspectiveCamera,
  type Camera,
} from "three";
import { isPassageTarget } from "@/lib/track/passages";
import { getOpeningElevations } from "@/lib/track/items/registry";
import type { Race } from "@/lib/track/race-simulation";
import type { RacePlayback } from "@/lib/track/race-playback";
import type { FieldSpec, Shape } from "@/lib/types";

type Feature = Extract<Shape, { kind: "ladder" | "divegate" }>;
export type ShotName = Feature["kind"] | "aerial" | "high" | "trackside";
type Segment = { start: number; end: number; feature?: Feature };
const up = new Vector3(0, 1, 0);
const { clamp, lerp } = MathUtils;

function positions(race: RacePlayback, time: number, count: number) {
  const result: Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const distance =
      race.takeoff?.distanceAt(time, i, count) ??
      race.distanceAt(time, i, count);
    if (distance !== null) result.push(race.racerPoint(distance, i));
  }
  return result;
}

// Keep consecutive rungs in one shot. Ignore unused props and combine short gaps
// with adjacent coverage so dense layouts never trigger a flurry of cuts.
function segments(path: Vector3[], duration: number, shapes: readonly Shape[]) {
  const cues: Segment[] = [];
  const dt = duration / (path.length - 1);
  for (const feature of shapes) {
    if (feature.kind !== "ladder" && feature.kind !== "divegate") continue;
    const heights = getOpeningElevations(feature);
    const radius = clamp(feature.width * 0.65, 0.45, 2);
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      if (
        Math.hypot(p.x - feature.x, p.z - feature.y) > radius ||
        !heights.some((y) => Math.abs(p.y - y) < radius)
      )
        continue;
      const t = i * dt;
      const previous = cues.at(-1);
      if (
        previous?.feature === feature &&
        t - previous.end < (feature.kind === "ladder" ? 1.5 : 0.35) &&
        t - previous.start < 3.2
      ) {
        previous.end = t;
      } else cues.push({ start: t, end: t, feature });
    }
  }
  const result: Segment[] = [];
  let cursor = 0;
  function fill(end: number) {
    const n = clamp(Math.round((end - cursor) / 2.35), 1, 128);
    const step = (end - cursor) / n;
    for (let i = 0; i < n; i++)
      result.push({ start: cursor + i * step, end: cursor + (i + 1) * step });
  }
  for (const cue of cues.sort((a, b) => a.start - b.start)) {
    if (cue.start < cursor) continue;
    const dive = cue.feature?.kind === "divegate";
    let start = Math.max(cursor, cue.start - (dive ? 1.12 : 0.45));
    let end = Math.min(
      duration,
      Math.max(start + 1.65, cue.end + (dive ? 0.9 : 0.35))
    );
    if (start - cursor < 1.25) start = cursor;
    if (duration - end < 1.25) end = duration;
    if (end - start < 1.2 && result.length) continue;
    if (start > cursor) fill(start);
    result.push({ ...cue, start, end });
    cursor = end;
  }
  if (cursor < duration) fill(duration);
  return result;
}

type Shot = Segment & {
  name: ShotName;
  angle: number;
  center: Vector3;
  eye(u: number): Vector3;
  aerialFocus?: (time: number) => Vector3;
  fov: number;
};

type ShotPose = { focus: Vector3; eye: Vector3; fov: number };

function* planLap(
  race: RacePlayback,
  lap: number,
  count: number,
  field?: FieldSpec
) {
  const { duration } = race;
  const steps = clamp(
    Math.ceil(Math.max(duration * 18, race.length * 2)),
    32,
    4096
  );
  const path: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    if (i % 64 === 0) yield;
    const fraction = i / steps;
    const points = positions(
      race,
      (lap + Math.min(fraction, 0.99999999)) * duration,
      count
    );
    path.push(
      !points.length
        ? race.point(fraction * race.length)
        : points
            .reduce((v, p) => v.add(p), new Vector3())
            .divideScalar(points.length)
    );
  }
  // Extend the aim filter behind the timing gate on the launch lap. Clamping
  // its past samples to the gate makes the camera brake while the pack flies on.
  const approach = [path[0]];
  if (lap === 0 && race.takeoff) {
    // Cover the 0.30 s handoff plus the filter's 0.36 s look-behind.
    for (let i = 1; i <= 17; i++) {
      const points = positions(race, -i / 25, count);
      approach.push(
        points.length
          ? points
              .reduce((v, p) => v.add(p), new Vector3())
              .divideScalar(points.length)
          : path[0]
      );
    }
  }
  function at(t: number) {
    if (t < 0 && approach.length > 1) {
      const f = Math.min(-t * 25, approach.length - 1);
      const i = Math.min(approach.length - 2, Math.floor(f));
      return approach[i].clone().lerp(approach[i + 1], f - i);
    }
    const f = clamp(t / duration, 0, 1) * steps;
    const i = Math.min(steps - 1, Math.floor(f));
    return path[i].clone().lerp(path[i + 1], f - i);
  }
  // A symmetric window damps rapid reversals without lag or frame history.
  // Use the same aim when playing, scrubbing and rendering an export.
  function aimAt(t: number) {
    const aim = new Vector3();
    for (let i = -6; i <= 6; i++)
      aim.addScaledVector(at(t + i * 0.06), (7 - Math.abs(i)) / 49);
    return aim;
  }
  const edit = segments(path, duration, race.shapes ?? []);
  // Show the shape of the most winding sector from above. Leave dedicated
  // obstacle shots intact and favour the middle of the lap on straight tracks.
  let overview: Segment | undefined;
  let bestScore = -Infinity;
  for (const segment of edit) {
    if (segment.feature || segment.end - segment.start < 1.2) continue;
    const { start, end } = segment;
    const first = at(start).setY(0);
    let previous = first;
    let length = 0;
    for (let i = 1; i <= 12; i++) {
      const current = at(lerp(start, end, i / 12)).setY(0);
      length += current.distanceTo(previous);
      previous = current;
    }
    if (length < 1) continue;
    const bend = 1 - first.distanceTo(previous) / length;
    const score =
      bend +
      0.1 * (end - start) -
      0.25 * Math.abs((start + end) / duration - 1);
    if (score > bestScore) {
      bestScore = score;
      overview = segment;
    }
  }
  // Score adjacent angles as a sequence. A good isolated shot can otherwise
  // force a half-turn across the track on the way in or out.
  type Choice = {
    angle: number;
    exit: Vector3;
    cost: number;
    previous?: Choice;
  };
  let choices: Choice[] = [];
  const shots: Shot[] = [];
  for (const [index, { start, end, feature }] of edit.entries()) {
    const samples = Array.from({ length: 13 }, (_, i) =>
      at(lerp(start, end, i / 12))
    );
    const center = samples
      .reduce((v, p) => v.add(p), new Vector3())
      .divideScalar(samples.length);
    const direction = samples[12].clone().sub(samples[0]).setY(0).normalize();
    if (direction.lengthSq() < 0.01) direction.set(1, 0, 0);
    const ladder = feature?.kind === "ladder";
    const axis = ladder
      ? MathUtils.degToRad(feature.rotation)
      : Math.atan2(direction.x, direction.z) + Math.PI / 2;
    const scale = clamp(
      Math.max(...samples.map((p) => p.distanceTo(center))) / 9,
      0.37,
      1.3
    );
    const aerial = edit[index] === overview;
    const altitude = clamp(16 * scale, 8, 21);
    const radius = aerial
      ? altitude * 0.36
      : ladder
        ? clamp(feature.width * 4, 7.5, 11)
        : feature
          ? 8.6
          : Math.max(7.5, 10 * scale);
    // Look over finish structures as the pack comes back to the grid.
    const high =
      index % 3 === 0 || (index === edit.length - 1 && !!race.takeoff);
    const rise = aerial ? altitude : feature ? 3 : scale * (high ? 5.7 : 2.6);
    const travel = aerial ? 0 : feature ? 0 : radius * 0.38;
    // Try both sides of the action. Penalize positions outside the venue, close
    // fly-bys and large changes of subject distance throughout the shot.
    function eye(angle: number, u: number) {
      const yaw = angle + (ladder ? (u - 0.5) * 1.1 : 0);
      const camera = center
        .clone()
        .addScaledVector(direction, (u - 0.5) * travel);
      camera.x += radius * Math.sin(yaw);
      camera.z += radius * Math.cos(yaw);
      camera.y += ladder ? 4 - 3 * u : rise;
      // The hall renderer cuts the roof away above the ceiling.
      if (aerial) {
        const aim = aerialFocus(lerp(start, end, u));
        camera.x += aim.x - center.x;
        camera.z += aim.z - center.z;
      } else if (field?.ceilingHeight)
        camera.y = Math.min(
          camera.y,
          Math.max(0.3, field.ceilingHeight - 0.35)
        );
      return camera;
    }
    // Move parallel to the floor with a fixed heading, so a hairpin
    // does not whip the horizon around as the pack reverses direction.
    function aerialFocus(time: number) {
      const aim = aimAt(time).lerp(center, 0.52);
      aim.y = center.y;
      return aim;
    }
    const options: Choice[] = [];
    for (let k = 0; k < 12; k++) {
      yield;
      const angle = axis + (k * Math.PI) / 6;
      let penalty = 0;
      const ranges = samples.map((point, i) => {
        const p = eye(angle, i / 12);
        if (race.obscured?.(p, point)) penalty += i === 0 || i === 12 ? 4 : 1.5;
        // A banner near the lens can fill the frame even when its edge
        // only briefly crosses the line to the pack between samples.
        if (race.obscured && i % 2 === 0) {
          const foreground = p.clone().lerp(point, 0.45);
          foreground.y += 0.65;
          if (race.obscured(p, foreground)) penalty += 3;
        }
        if (field)
          penalty += Math.max(
            0,
            0.35 - p.x,
            0.35 - p.z,
            p.x - field.width + 0.35,
            p.z - field.height + 0.35
          );
        return p.distanceTo(point);
      });
      const near = Math.min(...ranges);
      const cost =
        penalty * 3 +
        Math.max(...ranges) -
        near +
        Math.max(0, 0.85 * radius - near) ** 2 * 8 +
        Math.abs(Math.sin(angle - axis)) * (ladder ? 16 : 1);
      const entry = eye(angle, 0).sub(samples[0]).setY(0).normalize();
      const exit = eye(angle, 1).sub(samples[12]).setY(0).normalize();
      const option: Choice = { angle, exit, cost };
      for (const previous of choices) {
        const turn = entry.angleTo(previous.exit);
        const total = cost + previous.cost + 14 * turn * turn;
        if (!option.previous || total < option.cost) {
          option.cost = total;
          option.previous = previous;
        }
      }
      options.push(option);
    }
    choices = options;
    const name: ShotName =
      feature?.kind ?? (aerial ? "aerial" : high ? "high" : "trackside");
    shots.push({
      start,
      end,
      name,
      angle: axis,
      feature,
      center,
      eye(u: number) {
        return eye(this.angle, u);
      },
      aerialFocus: aerial ? aerialFocus : undefined,
      fov: aerial ? 50 : feature ? 48 : high ? 36 : 40,
    });
  }
  let choice: Choice | undefined = choices.reduce((a, b) =>
    a.cost < b.cost ? a : b
  );
  for (let i = shots.length - 1; i >= 0 && choice; i--) {
    shots[i].angle = choice.angle;
    choice = choice.previous;
  }
  const moves = shots.slice(1).map((to, i) => {
    const from = shots[i];
    const half = Math.min(
      0.6,
      (from.end - from.start) * 0.34,
      (to.end - to.start) * 0.34
    );
    const before = from.eye(1).sub(aimAt(from.end));
    const after = to.eye(0).sub(aimAt(to.start));
    return {
      from,
      to,
      start: from.end - half,
      end: to.start + half,
      turn: wrap(Math.atan2(after.x, after.z) - Math.atan2(before.x, before.z)),
    };
  });
  const bounds = new Box3().setFromPoints(path);
  for (const item of race.shapes ?? []) {
    if (
      !isPassageTarget(item) &&
      item.kind !== "startfinish" &&
      item.kind !== "tunnel"
    )
      continue;
    const half = item.kind === "flag" ? item.radius : item.width / 2;
    const height =
      item.kind === "flag"
        ? (item.poleHeight ?? 3.5)
        : "height" in item
          ? (item.height ?? 0)
          : 0;
    const y = ("elevation" in item ? (item.elevation ?? 0) : 0) + height;
    bounds.expandByPoint(new Vector3(item.x - half, 0, item.y - half));
    bounds.expandByPoint(new Vector3(item.x + half, y, item.y + half));
  }
  // Approach along the starting straight so posts at the sides of the
  // opening do not obscure the grid. Stay near the first camera's side.
  const side = shots[0].eye(0).sub(at(0)).setY(0).normalize();
  const heading = (race.takeoff?.heading ?? race.pose(0).forward)
    .clone()
    .setY(0)
    .normalize();
  if (heading.dot(side) < 0) heading.negate();
  heading.lerp(side, race.takeoff?.heading ? 0.51 : 0.3);
  const gridYaw = Math.atan2(heading.x, heading.z);
  return {
    shots,
    moves,
    at,
    aimAt,
    bounds,
    gridYaw,
    previous: null as ShotPose | null,
    framing: framingEnvelope(),
    probe: new PerspectiveCamera(),
  };
}

function workForLap(
  race: RacePlayback,
  lap: number,
  count: number,
  field?: FieldSpec
) {
  return lapWork(planLap(race, lap, count, field));
}

// Keep the active lap and one pending job. Timeline reads of the active lap
// never consume the pending plan or change which camera is on screen.
export function planRaceShots(race: RacePlayback, field?: FieldSpec) {
  let cache: { lap: number; count: number; plan: LapPlan } | undefined;
  let pending:
    | { lap: number; count: number; work: ReturnType<typeof workForLap> }
    | undefined;
  function job(lap: number, count: number) {
    if (pending?.lap !== lap || pending.count !== count)
      pending = { lap, count, work: workForLap(race, lap, count, field) };
    return pending.work;
  }
  function shots(lap: number, count: number) {
    if (cache?.lap === lap && cache.count === count) return cache.plan;
    let previous: ShotPose | null = null;
    if (lap > 0) {
      const prior =
        cache?.lap === lap - 1 && cache.count === count
          ? cache.plan
          : workForLap(race, lap - 1, count, field).finish();
      previous = shotPose(
        prior.shots[prior.shots.length - 1],
        race.duration,
        prior.aimAt
      );
    }
    const plan = job(lap, count).finish();
    plan.previous = previous;
    cache = { lap, count, plan };
    pending = undefined;
    return plan;
  }
  shots.prepareNextLap = (lap: number, count: number, until: number) =>
    job(lap + 1, count).advance(until);
  return shots;
}

export const raceIntroSeconds = 3.5;

// Hold pilots on their own lanes until their staggered starts. For a narrow
// opening, keep the regular stagger if there isn't room to line up safely.
export function gridDistance(
  race: Race,
  time: number,
  index: number,
  count: number
) {
  const d =
    race.takeoff?.distanceAt(time, index, count) ??
    race.distanceAt(Math.max(0, time), index, count);
  if (d !== null || time >= index * race.startGap) return d;
  const start = race.racerPoint(0, index);
  for (let i = 0; i < index; i++) {
    const other = race.racerPoint(0, i);
    if (other.distanceTo(start) < 0.42) return null;
  }
  return 0;
}

// Fit the whole course in the opening view. Move along a descending arc
// with an exponential change of range so the last few metres feel gradual.
function launch(
  camera: PerspectiveCamera,
  bounds: Box3,
  gridYaw: number,
  start: Vector3,
  focus: Vector3,
  seconds: number,
  blend: number,
  shotFov: number,
  pads: boolean
) {
  const u = MathUtils.smootherstep(seconds, -raceIntroSeconds + 0.25, 0);
  const end = camera.position.clone().sub(focus);
  const azimuth = Math.atan2(end.x, end.z);
  const turn =
    MathUtils.euclideanModulo(azimuth - gridYaw + Math.PI, 2 * Math.PI) -
    Math.PI;
  const yaw = lerp(
    Math.round(gridYaw / Math.PI) * Math.PI,
    gridYaw + turn * blend,
    u
  );
  const pitch = lerp(
    1.13,
    lerp(pads ? 0.3 : 0.52, Math.atan2(end.y, Math.hypot(end.x, end.z)), blend),
    u
  );
  const fov = lerp(48, lerp(40, shotFov, blend), u);
  const size = bounds.getSize(new Vector3());
  const slope = Math.tan(MathUtils.degToRad(24)) / camera.zoom;
  const reach = Math.max(
    size.x / camera.aspect,
    size.z * Math.sin(1.13) + size.y * Math.cos(1.13)
  );
  const wide = Math.max(
    6,
    reach / (1.65 * slope) +
      (size.z * Math.cos(1.13) + size.y * Math.sin(1.13)) / 2
  );
  const near = lerp(3.75, end.length(), blend);
  const distance = wide * Math.pow(near / wide, u);
  focus.lerpVectors(
    bounds.getCenter(new Vector3()),
    start.clone().lerp(focus, blend),
    1 - (1 - u) ** 1.55
  );
  camera.position
    .setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw)
    .add(focus);
  return fov;
}

// Reserve room before the pack spreads out. Adjacent keys both cover the
// interval between them, so easing between keys never cuts into its peak.
// Cache only the most recent lens for this lap. No playback history is needed.
function framingEnvelope() {
  let lens = "";
  const peaks = new Map<number, number>();
  return (
    camera: PerspectiveCamera,
    time: number,
    sample: (t: number) => number
  ) => {
    const key = camera.aspect + "/" + camera.zoom;
    if (key !== lens) {
      peaks.clear();
      lens = key;
    }
    const step = 0.32;
    const index = Math.floor(time / step);
    function peak(i: number) {
      let value = peaks.get(i);
      if (value === undefined) {
        value = 0;
        for (let k = 0; k <= 6; k++)
          value = Math.max(value, sample((i + k / 6) * step));
        peaks.set(i, value);
      }
      return value;
    }
    const here = peak(index);
    return lerp(
      Math.max(here, peak(index - 1)),
      Math.max(here, peak(index + 1)),
      MathUtils.smoothstep(time / step - index, 0, 1)
    );
  };
}

export function directCamera(
  camera: Camera,
  race: RacePlayback,
  seconds: number,
  count: number,
  plan: ReturnType<typeof planRaceShots>
) {
  const time = Math.max(seconds, 0);
  const lap = race.closed ? Math.floor(time / race.duration) : 0;
  const edit = plan(lap, count);
  const extra = compose(camera, race, seconds, count, edit, lap);
  if (!(camera instanceof PerspectiveCamera)) return;
  const offset = lap * race.duration;
  const start = lap ? 0 : -raceIntroSeconds - (race.takeoff?.duration ?? 0);
  const end = race.duration * 0.99999999;
  const room = edit.framing(camera, seconds - offset, (sample) => {
    const probe = edit.probe;
    probe.aspect = camera.aspect;
    probe.zoom = camera.zoom;
    return compose(
      probe,
      race,
      offset + clamp(sample, start, end),
      count,
      edit,
      lap
    );
  });
  // A fast pass between samples must still fit inside the viewport.
  // Adjacent laps have independent look-ahead windows. Meet at the
  // actual clearance at the seam, including on narrow portrait screens.
  const t = seconds - offset;
  const edge = lap === 0 ? race.duration - t : Math.min(t, race.duration - t);
  const weight = race.closed ? MathUtils.smoothstep(edge, 0, 0.4) : 1;
  camera.translateZ(lerp(extra, Math.max(room, extra), weight));
}

type LapPlan = ReturnType<ReturnType<typeof workForLap>["finish"]>;

function wrap(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function shotPose(shot: Shot, t: number, aimAt: LapPlan["aimAt"]) {
  const u = clamp((t - shot.start) / (shot.end - shot.start), 0, 1);
  const focus = shot.aerialFocus?.(t) ?? aimAt(t + 0.05);
  if (!shot.aerialFocus) {
    focus.lerp(shot.center, shot.feature?.kind === "ladder" ? 0.38 : 0.18);
    focus.y += 0.13;
  }
  return { focus, eye: shot.eye(u), fov: shot.fov };
}

// Interpolate around the subject, keeping the horizon level. Anchor the
// turn at the cut so passing through +/-pi cannot reverse the orbit.
function orbitBetween(
  left: ShotPose,
  right: ShotPose,
  focus: Vector3,
  mix: number,
  anchor: number
): ShotPose {
  const offsetA = left.eye.clone().sub(left.focus);
  const offsetB = right.eye.clone().sub(right.focus);
  const yaw = Math.atan2(offsetA.x, offsetA.z);
  const turn = Math.atan2(offsetB.x, offsetB.z) - yaw;
  const arc = anchor + wrap(turn - anchor);
  const eye = offsetA
    .setFromSphericalCoords(
      lerp(offsetA.length(), offsetB.length(), mix),
      lerp(offsetA.angleTo(up), offsetB.angleTo(up), mix),
      yaw + arc * mix
    )
    .add(focus);
  return { eye, focus, fov: lerp(left.fov, right.fov, mix) };
}

function movingPose(edit: LapPlan, shot: Shot, t: number) {
  const { aimAt, moves, previous } = edit;
  const move = moves.find((m) => t >= m.start && t <= m.end);
  if (!move) {
    const pose = shotPose(shot, t, aimAt);
    const join = Math.min(1.2, moves[0]?.start ?? edit.shots[0].end * 0.75);
    if (!previous || t >= join) return pose;
    const mix = MathUtils.smoothstep(t, 0, join);
    const focus = previous.focus
      .clone()
      .sub(aimAt(0))
      .add(aimAt(t))
      .lerp(pose.focus, mix);
    const exit = previous.eye.clone().sub(previous.focus);
    const entry = shot.eye(0).sub(aimAt(0));
    return orbitBetween(
      previous,
      pose,
      focus,
      mix,
      wrap(Math.atan2(entry.x, entry.z) - Math.atan2(exit.x, exit.z))
    );
  }
  const { from, to, start, end } = move;
  const u = (t - start) / (end - start);
  const mix = MathUtils.smoothstep(u, 0, 1);
  // Ease the outgoing camera to a stop and accelerate the incoming one.
  // Keep the focus relative to the pack as it flies through the transition.
  const a = lerp(start, from.end, u * (2 - u));
  const b = lerp(to.start, end, u * u);
  const left = shotPose(from, a, aimAt);
  const right = shotPose(to, b, aimAt);
  const focus = left.focus
    .clone()
    .sub(aimAt(a))
    .lerp(right.focus.clone().sub(aimAt(b)), mix)
    .add(aimAt(t));
  return orbitBetween(left, right, focus, mix, move.turn);
}

function compose(
  camera: Camera,
  race: RacePlayback,
  seconds: number,
  count: number,
  edit: LapPlan,
  lap: number
) {
  const { shots, aimAt, bounds, gridYaw } = edit;
  const time = Math.max(seconds, 0);
  const t = time - lap * race.duration;
  const index = shots.findIndex((s) => t < s.end);
  const shot = shots[index < 0 ? shots.length - 1 : index];
  const pose = movingPose(edit, shot, t);
  const { focus } = pose;
  camera.position.copy(pose.eye);
  let fov = pose.fov;
  const opening = Math.min(1.35, edit.moves[0]?.start ?? shot.end * 0.85);
  if (
    camera instanceof PerspectiveCamera &&
    race.source === "simulation" &&
    seconds < opening &&
    shot === shots[0]
  ) {
    const blend = MathUtils.smootherstep(time, 0, opening);
    const flight = race.takeoff;
    const pilots = positions(race, seconds, count);
    const start =
      flight && seconds < 0 && pilots.length
        ? pilots
            .reduce((sum, p) => sum.add(p), new Vector3())
            .divideScalar(pilots.length)
        : aimAt(time);
    if (flight && seconds < 0) {
      const merge = MathUtils.smootherstep(
        seconds,
        -Math.min(0.3, flight.duration * 0.35),
        0
      );
      if (merge > 0) start.lerp(aimAt(seconds), merge);
    }
    start.y += 0.08;
    fov = launch(
      camera,
      bounds,
      gridYaw,
      start,
      focus,
      seconds + (flight?.duration ?? 0),
      blend,
      shot.fov,
      !!flight
    );
  }
  camera.up.copy(up);
  camera.lookAt(focus);
  if (!(camera instanceof PerspectiveCamera)) return 0;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  // Back up along the optical axis only when a spread-out pack or a narrow
  // viewport needs extra room. This leaves the horizon and aim unchanged.
  const inverse = camera.quaternion.clone().invert();
  const half =
    Math.tan(MathUtils.degToRad(camera.getEffectiveFOV() / 2)) * 0.82;
  let extra = 0;
  for (const p of positions(race, race.takeoff ? seconds : time, count)) {
    const q = p.clone().sub(focus).applyQuaternion(inverse);
    const span = Math.max(
      (Math.abs(q.x) + 0.24) / camera.aspect,
      Math.abs(q.y) + 0.24
    );
    extra = Math.max(
      extra,
      span / half + q.z - camera.position.distanceTo(focus)
    );
  }
  return extra;
}
