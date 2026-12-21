import { describe, expect, it } from "vitest";
import {
  createVideoPath,
  createVideoSampler,
  videoTiming,
} from "@/lib/export/flythrough/video-path";
import { DEFAULT_FPV_SETTINGS as settings } from "@/lib/track/fpv-settings";
import type { PolylineShape } from "@/lib/types";

const line: PolylineShape = {
  kind: "polyline",
  id: "lap",
  x: 0,
  y: 0,
  rotation: 0,
  closed: true,
  points: [
    { x: 10, y: 10, z: 1 },
    { x: 20, y: 10, z: 2 },
    { x: 20, y: 18, z: 4 },
    { x: 5, y: 18, z: 1 },
    { x: 5, y: 10, z: 1 },
  ],
  leadIn: {
    points: [
      { x: 1, y: 5, z: 0 },
      { x: 6, y: 6, z: 0.5 },
      { x: 10, y: 10, z: 1 },
    ],
  },
  startFinishId: "gate",
};

describe("seamless WebM", () => {
  it("skips takeoff and matches the camera across the seam without encoding the boundary twice", () => {
    const normal = createVideoPath(line, false)!;
    const loop = createVideoPath(line, true)!;
    expect(normal.samplePoint(0).x).toBe(1);
    expect(loop.samplePoint(0).x).toBeCloseTo(10);
    expect(loop.playbackLength).toBeLessThan(normal.playbackLength);
    const { frames, sample, frameDuration, duration } = createVideoSampler(
      loop,
      settings
    );
    expect(frames * frameDuration).toBeCloseTo(duration);
    const first = sample(0);
    let last = first;
    for (let i = 1; i < frames; i++) last = sample(i);
    const boundary = sample(frames);
    expect(last.position.distanceTo(first.position)).toBeGreaterThan(0.01);
    const next = sample(frames + 1);
    expect(boundary.position.distanceTo(last.position)).toBeCloseTo(
      next.position.distanceTo(boundary.position),
      2
    );
    expect(boundary.position.distanceTo(first.position)).toBeLessThan(1e-8);
    expect(boundary.lookTarget.distanceTo(first.lookTarget)).toBeLessThan(1e-8);
    expect(boundary.up.distanceTo(first.up)).toBeLessThan(1e-8);
    expect(boundary.bankAngle).toBeCloseTo(first.bankAngle, 9);
    expect(line.leadIn!.points[0].x).toBe(1);
  });
  it("uses the first waypoint without pads and ignores a remembered loop preference on open routes", () => {
    const route = { ...line, leadIn: undefined, startFinishId: undefined };
    expect(createVideoPath(route, true)!.samplePoint(0).x).toBeCloseTo(
      route.points[0].x
    );
    const open = { ...route, closed: false };
    const path = createVideoPath(open, true)!;
    expect(path.loop).toBe(false);
    expect(videoTiming(path, 7)).toEqual(
      videoTiming(createVideoPath(open, false)!, 7)
    );
    expect(path.samplePoint(1)).not.toEqual(path.samplePoint(0));
  });
  it("keeps the normal duration estimate in sync with takeoff acceleration", () => {
    const path = createVideoPath(line, false)!;
    const { duration } = videoTiming(path, 7);
    expect(duration).toBeGreaterThan(path.length / 7);
    expect(duration).toBe(path.playbackLength / 7);
  });
});
