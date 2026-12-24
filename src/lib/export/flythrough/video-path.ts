import type { PolylineShape } from "@/lib/types";
import { createFpvFlightPath } from "@/lib/track/fpvCamera";
import { advanceFpvProgress, type FpvSettings } from "@/lib/track/fpv-settings";

export const FPS = 60;

export function createVideoPath(route: PolylineShape, seamless: boolean) {
  const loop = seamless && !!route.closed;
  const flight = createFpvFlightPath(route, { lapOnly: loop });
  if (!flight) return null;
  return { ...flight, loop };
}

export function videoTiming(
  path: NonNullable<ReturnType<typeof createVideoPath>>,
  speed: number
) {
  const seconds = path.playbackLength / speed;
  const frames = Math.max(
    1,
    path.loop ? Math.round(seconds * FPS) : Math.ceil(seconds * FPS)
  );
  return {
    frames,
    duration: path.loop ? frames / FPS : seconds,
    frameDuration: 1 / FPS,
  };
}

/** Sample in encoding order. Loop frames cover [0, 1) with equal steps,
 * so the last-to-first interval is exactly one frame too. */
export function createVideoSampler(
  path: NonNullable<ReturnType<typeof createVideoPath>>,
  settings: FpvSettings
) {
  const timing = videoTiming(path, settings.speedMps);
  const { frames, frameDuration } = timing;
  let bank = 0;
  const sample = (index: number) => {
    const progress = path.loop
      ? (((index % frames) + frames) % frames) / frames
      : advanceFpvProgress(
          0,
          index * frameDuration,
          path.playbackLength,
          settings.speedMps,
          path.closed
        );
    const pose = path.poseAt(
      progress,
      bank,
      index === 0 && !path.loop ? 0 : frameDuration,
      settings
    );
    bank = pose.bankAngle;
    return pose;
  };
  // Warm the exponential bank filter across the seam. Three seconds
  // reduces the initial bank error below 1e-11 even for very short laps.
  if (path.loop && settings.bankingEnabled) {
    for (let i = -3 * FPS; i < 0; i++) sample(i);
  }
  return { ...timing, sample };
}
