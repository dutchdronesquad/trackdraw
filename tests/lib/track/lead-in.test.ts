import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import { afterEach, it, expect, vi } from "vitest";
import { DEFAULT_FPV_SETTINGS } from "@/lib/track/fpv-settings";
import { getLeadIn, startGateOffer, withLeadIn } from "@/lib/track/lead-in";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import {
  createDefaultDesign,
  serializeDesign,
  serializeDesignForShare,
  parseDesign,
} from "@/lib/track/design";
import {
  createFpvFlightPath,
  FPV_PATH_HEIGHT_OFFSET,
} from "@/lib/track/fpvCamera";
import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import { polylineToSvg } from "@/lib/export/svg/polyline";
import type { Shape, PolylineShape, TrackDesign } from "@/lib/types";
import { useEditor } from "@/store/editor";
import {
  resetEditorStore,
  gateDraft,
  polylineDraft,
} from "../../helpers/editor-store";

afterEach(() => vi.useRealTimers());
function setup(legacy = false) {
  const gate = { ...gateDraft({ x: 10, y: 10 }), id: "gate" };
  const pad = {
    kind: "startfinish",
    width: 3,
    x: 1,
    y: 5,
    rotation: 0,
    id: "pads",
  } as const;
  const points = [
    { x: 10, y: 10, z: 2 },
    { x: 20, y: 10, z: 2 },
    { x: 20, y: 18, z: 2 },
    { x: 5, y: 18, z: 2 },
    { x: 5, y: 10, z: 2 },
  ];
  if (legacy) points.splice(5, 0, { x: pad.x, y: pad.y, z: 0 });
  const line: PolylineShape = {
    ...polylineDraft({ closed: true, points }),
    id: "lap",
  };
  const shapes: Shape[] = [pad, gate, line];
  const design: TrackDesign = {
    ...createDefaultDesign(),
    shapeOrder: shapes.map((s) => s.id),
    shapeById: Object.fromEntries(shapes.map((s) => [s.id, s])),
  };
  const offer = startGateOffer(design, line)!;
  const linked = { ...line, ...withLeadIn(line, offer) };
  return { design, line, linked, offer, pad, gate };
}

it("joins the lap tangentially with eased heights and keeps lap distance and numbering independent", () => {
  const { design, line, linked } = setup();
  expect(getLeadIn(linked)!.join).toEqual(getLeadIn(linked)!.gate);
  const b = getLeadIn(linked)!;
  expect(b.points[0]).toEqual({ x: 1, y: 5, z: 0 });
  expect(b.samples[1].z).toBeLessThan(0.01);

  expect(b.join.z).toBeCloseTo(2);
  const a = b.samples.at(-2)!,
    c = line.points[1];
  const angle = (x: number, y: number) => Math.atan2(y, x);
  expect(
    Math.abs(
      angle(b.join.x - a.x, b.join.y - a.y) -
        angle(c.x - b.join.x, c.y - b.join.y)
    )
  ).toBeLessThan(0.12);
  expect(getRaceLineProfile(design, linked).length).toBeCloseTo(
    getRaceLineProfile(design, line).length
  );
  expect([...getObstacleNumberMap(design, linked)]).toEqual([["gate", 1]]);
  expect(polylineToSvg(linked, 20)).toContain("Start/finish");
  expect(polylineToSvg(linked, 20)).toContain('stroke-dasharray="1 6"');
});
it("flies from the pads through the gate and then one full lap, stopping at that gate", () => {
  const { line, linked } = setup();
  const lap = createFpvFlightPath(line)!;
  const fpv = createFpvFlightPath(linked)!;
  expect(lap.closed).toBe(true);
  expect(fpv.closed).toBe(false);
  expect(fpv.samplePoint(0).toArray()).toEqual([1, FPV_PATH_HEIGHT_OFFSET, 5]);
  expect(fpv.samplePoint(1).distanceTo(lap.samplePoint(0))).toBeLessThan(0.001);
  // The first pass is an interior point, followed by every leg of the lap.
  const gateIndex = fpv.curve.points.findIndex(
    (point) => point.distanceTo(lap.samplePoint(0)) < 0.001
  );
  expect(gateIndex).toBeGreaterThan(0);
  expect(
    fpv.curve
      .getPoint(gateIndex / (fpv.curve.points.length - 1))
      .distanceTo(lap.samplePoint(0))
  ).toBeLessThan(0.001);
  expect(
    fpv.curve.points.slice(gateIndex, gateIndex + lap.curve.points.length)
  ).toEqual(lap.curve.points);
  // The FPV spline and the rendered line use different sampling densities.
  expect(
    Math.abs(fpv.length - lap.length - getLeadIn(linked)!.length)
  ).toBeLessThan(0.15);
});
it("keeps legacy layouts unchanged until conversion and separates the pads from the lap", () => {
  const { design, line, linked, offer, pad } = setup(true);
  expect(offer.throughPads).toBe(true);
  expect(line.points).toHaveLength(6);
  expect(linked.points).toHaveLength(5);
  expect(linked.points.some((p) => p.x === pad.x && p.y === pad.y)).toBe(false);
  expect(startGateOffer(design, { ...line, closed: false })).toBeNull();
  expect(startGateOffer(design, { ...line, locked: true })).toBeNull();
  expect(
    startGateOffer({ ...design, shapeOrder: ["gate", "lap"] }, line)
  ).toBeNull();
  expect(getLeadIn(line)).toBeNull();
});
it("round-trips an edited lead-in for files and shares, ignoring malformed references", () => {
  const { design, linked } = setup();

  linked.leadIn!.points[1].z = 1.6;
  design.shapeById.lap = linked;
  for (const serialize of [serializeDesign, serializeDesignForShare]) {
    const parsed = parseDesign(JSON.parse(JSON.stringify(serialize(design))))!;
    expect(parsed.shapeById.lap).toMatchObject({
      leadIn: linked.leadIn,
      startFinishId: "gate",
    });
  }
  design.shapeById.lap = { ...linked, startFinishId: "missing" };
  expect(
    parseDesign(serializeDesign(design))!.shapeById.lap
  ).not.toHaveProperty("leadIn");
});
it.each(["pads", "gate"])(
  "removes the branch and restores it on undo when deleting %s",
  (id) => {
    const { design, linked } = setup();
    design.shapeById.lap = linked;
    const editor = resetEditorStore();
    editor.replaceDesign(design);
    const current = () =>
      useEditor.getState().track.design.shapeById.lap as PolylineShape;
    editor.updateShape("pads", { x: 2 });
    expect(current().leadIn?.points[0].x).toBe(2);
    vi.advanceTimersByTime(10);
    editor.removeShapes([id]);
    expect(current().leadIn).toBeUndefined();
    expect(current().points).toEqual(linked.points);
    useEditor.temporal.getState().undo();
    expect(current().leadIn?.points[0].x).toBe(2);
    useEditor.temporal.getState().redo();
    expect(current().leadIn).toBeUndefined();
  }
);

it("takes the first gate after the pads even when the authored lap starts elsewhere", () => {
  const { design, line } = setup(true);
  design.shapeById.other = { ...gateDraft({ x: 20, y: 18 }), id: "other" };
  design.shapeOrder.push("other");
  const rotated = {
    ...line,
    points: [...line.points.slice(1), line.points[0]],
  };
  const offer = startGateOffer(design, rotated)!;
  expect(offer.gate.shape.id).toBe("gate");
  expect(withLeadIn(rotated, offer)!.points![0]).toEqual(line.points[0]);
});

it("retains the gate when reversing and updates the join without changing manual handles", () => {
  const { design, linked } = setup();
  design.shapeById.lap = linked;
  const editor = resetEditorStore();
  editor.replaceDesign(design);

  editor.reversePolylinePoints("lap");
  const line = useEditor.getState().track.design.shapeById.lap as PolylineShape;
  expect(line.points[0]).toEqual(linked.points[0]);
  expect(line.leadIn!.points[1]).toEqual(linked.leadIn!.points[1]);
  expect(line.leadIn!.points.at(-1)).toEqual(linked.leadIn!.points.at(-1));
  expect(line.leadIn!.points.at(-1)).toEqual(getLeadIn(line)!.join);
});

it("takes off from rest on a flat route and rejoins the normal camera height before the gate", () => {
  const { linked } = setup();
  linked.points = linked.points.map((p) => ({ ...p, z: 0 }));
  linked.leadIn!.points[1].z = 0;
  const fpv = createFpvFlightPath(linked)!;
  const at = (seconds: number) =>
    fpv.poseAt(
      (seconds * 7) / fpv.playbackLength,
      0,
      1 / 60,
      DEFAULT_FPV_SETTINGS
    ).position;
  expect(at(0).toArray()).toEqual([1, 0.16, 5]);
  expect(at(0.5).y).toBeCloseTo(0.605);
  expect(at(1).y).toBeCloseTo(1.05);
  expect(at(0.25).distanceTo(at(0))).toBeLessThan(at(1).distanceTo(at(0.75)));
  expect(fpv.playbackLength - fpv.length).toBeCloseTo(3.5);
});

it("looks through the finish gate without extending the flight or pitching down", () => {
  const { linked } = setup();
  linked.points = linked.points.map((p) => ({ ...p, z: 0 }));
  linked.leadIn!.points[1].z = 0;
  const flight = createFpvFlightPath(linked)!;
  const finish = flight.samplePoint(1);
  expect(flight.samplePoint(1.01)).toEqual(finish);
  for (const left of [1, 0.5, 0.1, 0]) {
    const pose = flight.poseAt(
      1 - left / flight.playbackLength,
      0,
      1 / 60,
      DEFAULT_FPV_SETTINGS
    );
    expect(pose.position.y).toBeCloseTo(1.05);
    const direction = pose.lookTarget.clone().sub(pose.position);
    expect(direction.x).toBeGreaterThan(0.9);
    expect(direction.y).toBeGreaterThan(-0.45);
  }
});

it("connects when a lap closes or pads are placed, and drops the link when the timing role is cleared", () => {
  const { design, line, gate, pad } = setup();
  const editor = resetEditorStore();
  const current = () =>
    useEditor.getState().track.design.shapeById.lap as PolylineShape;
  design.shapeById.gate = {
    ...gate,
    meta: { timing: { role: "start_finish" } },
  };
  design.shapeById.lap = { ...line, closed: false };
  editor.replaceDesign(design);
  expect(current().leadIn).toBeUndefined();
  editor.closePolyline("lap");
  expect(current().startFinishId).toBe("gate");
  editor.removeShapes(["pads"]);
  expect(current().leadIn).toBeUndefined();
  const id = editor.addShape({
    kind: "startfinish",
    width: pad.width,
    x: pad.x,
    y: pad.y,
    rotation: 0,
  });
  expect(current().leadIn?.padsId).toBe(id);
  editor.updateShape("gate", { meta: undefined });
  expect(current().leadIn).toBeUndefined();
});

it("waits for confirmation before removing old waypoints on the pads", () => {
  const { design, gate, line } = setup(true);
  design.shapeById.gate = {
    ...gate,
    meta: { timing: { role: "start_finish" } },
  };
  resetEditorStore().replaceDesign(design);
  const current = useEditor.getState().track.design.shapeById
    .lap as PolylineShape;
  expect(current.points).toEqual(line.points);
  expect(current.leadIn).toBeUndefined();
});

it("links on load, follows the pads and waits for a gate on the lap", () => {
  const { design, gate, line } = setup();
  design.shapeById.gate = {
    ...gate,
    meta: { timing: { role: "start_finish" } },
  };
  const editor = resetEditorStore();
  editor.replaceDesign(design);
  const current = () =>
    useEditor.getState().track.design.shapeById.lap as PolylineShape;
  expect(current().startFinishId).toBe(gate.id);
  expect(current().points).toEqual(line.points);
  editor.nudgeShapes(["pads"], 2, 0);
  expect(current().leadIn!.points[0].x).toBe(3);
  expect(current().leadIn!.points[1].x).toBeCloseTo(6.5);
  editor.updateShape(gate.id, { x: 40 });
  expect(current().leadIn).toBeUndefined();
  editor.updateShape(gate.id, { x: 10 });
  expect(current().startFinishId).toBe(gate.id);
});

it("exports the sampled approach separately without private waypoint metadata", () => {
  const { design, linked } = setup();
  design.shapeById[linked.id] = linked;
  const snapshot = toViewerDesignSnapshot(design);
  const line = snapshot.design.shapes.find((s) => s.kind === "polyline")!;
  expect(line.leadIn).toEqual(
    getLeadIn(linked)!.samples.map(({ x, y, z }) => ({ x, y, z }))
  );
  expect(line.points).toHaveLength(linked.points.length);
  expect(snapshot.requiredViewer.capabilities).toContain(
    "shape:polyline:lead-in"
  );
  expect(JSON.stringify(line)).not.toContain("padsId");
});
