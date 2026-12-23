import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import * as THREE from "three";
import { createFpvFlightPath } from "@/lib/track/fpvCamera";
import { advanceFpvProgress, type FpvSettings } from "@/lib/track/fpv-settings";
import type { PolylineShape, Shape } from "@/lib/types";
import type { LapVideo } from "@/lib/export/exportRace";
import { playhead, useFlythroughPlayback } from "@/store/flythrough-playback";
import {
  CAMERA_BLEND_SECONDS,
  cameraPose,
  restorePose,
  setFov,
  type CameraPose,
} from "./camera-pose";
import { drawNextPreview, usePausedFrames } from "./fly-player/previews";
import type { Handoff } from "./RaceSimulation";

/** Progress updates for the controls; the camera itself still moves every frame. */
const PUBLISH_INTERVAL_SECONDS = 0.1;

// Integral of smoothstep. The route clock accelerates from rest to real time
// across the overlap, independent of where individual frames land.
function routeTime(elapsed: number, duration: number, overlap: number) {
  const remaining = duration - elapsed;
  if (remaining <= 0) return overlap / 2 - remaining;
  if (remaining >= overlap) return 0;
  const t = 1 - remaining / overlap;
  return overlap * t * t * t * (1 - 0.5 * t);
}

function blendCamera(
  camera: THREE.Camera,
  from: CameraPose,
  to: CameraPose,
  fraction: number,
  // Stay higher through the middle of the approach and rise early on the way back.
  arc = 0.8
) {
  const t = THREE.MathUtils.smootherstep(fraction, 0, 1);
  camera.position.lerpVectors(from.position, to.position, t);
  camera.position.y +=
    Math.abs(from.position.y - to.position.y) * arc * t * (1 - t);
  camera.quaternion.slerpQuaternions(from.quaternion, to.quaternion, t);
  camera.up.lerpVectors(from.up, to.up, t).normalize();
  setFov(camera, THREE.MathUtils.lerp(from.fov, to.fov, t));
}

export function DroneCamera({
  returning = false,
  onReturned,
  shapes,
  playing,
  settings,
  lineId,
  rate = 1,
  handoffRef,
  video = null,
  onProgress,
  onFinish,
  onUnavailable,
}: {
  returning?: boolean;
  onReturned?: () => void;
  shapes: Shape[];
  playing: boolean;
  settings: FpvSettings;
  /** The Race Line to fly, or the first one. */
  lineId?: string;
  rate?: number;
  /** Set when another camera hands over in the middle of a lap. */
  handoffRef?: RefObject<Handoff | null>;
  video?: LapVideo | null;
  onProgress?: (value: number | null) => void;
  onFinish: () => void;
  onUnavailable: () => void;
}) {
  const { camera, scene, gl, size, invalidate } = useThree();
  const paused = !playing && !returning && !video;
  const refresh = usePausedFrames(paused, invalidate);
  useEffect(() => refresh(), [refresh, settings, lineId]);
  const orbit = useRef<CameraPose | null>(null);
  const motion = useRef<{
    from: CameraPose;
    to: CameraPose;
    elapsed: number;
    duration: number;
    overlap: number;
    followsRoute: boolean;
    /** The lap runs on while the picture flies over from another camera. */
    live?: boolean;
  } | null>(null);
  const progress = useRef(0);
  const bank = useRef(0);
  const sincePublish = useRef(0);
  const routes = shapes.filter(
    (shape): shape is PolylineShape =>
      shape.kind === "polyline" && shape.points.length >= 2
  );
  const route = routes.find(({ id }) => id === lineId) ?? routes[0];
  const flightPath = useMemo(
    () => (route ? createFpvFlightPath(route) : null),
    [route]
  );

  // Restore before OrbitControls can resume on the next frame. A passive
  // cleanup can run after controls have already consumed the FPV pose.
  useLayoutEffect(() => {
    const saved = cameraPose(camera);
    orbit.current = saved;
    return () => {
      motion.current = null;
      restorePose(camera, saved);
    };
  }, [camera]);

  const applyPose = useCallback(
    (delta: number) => {
      if (!flightPath) return;
      const pose = flightPath.poseAt(
        progress.current,
        bank.current,
        delta,
        settings
      );
      bank.current = pose.bankAngle;
      setFov(camera, settings.fov);
      camera.position.copy(pose.position);
      camera.up.copy(pose.up);
      camera.lookAt(pose.lookTarget);
      camera.rotateZ(pose.bankAngle);
    },
    [camera, flightPath, settings]
  );

  const durationSeconds =
    flightPath && settings.speedMps > 0
      ? flightPath.playbackLength / settings.speedMps
      : null;
  // The route runs from the pads to the finish. The timeline counts the lap
  // from 0 to 1 and keeps the lead-in below zero, like the race does.
  const lead = flightPath
    ? flightPath.leadLength / flightPath.playbackLength
    : 0;
  const toLap = useCallback(
    (at: number) => (at < lead ? at / lead - 1 : (at - lead) / (1 - lead)),
    [lead]
  );
  const toRoute = useCallback(
    (at: number) => (at < 0 ? (1 + at) * lead : lead + at * (1 - lead)),
    [lead]
  );
  const publish = useCallback(() => {
    sincePublish.current = 0;
    useFlythroughPlayback
      .getState()
      .publish(
        toLap(progress.current),
        durationSeconds && durationSeconds * (1 - lead),
        (durationSeconds ?? 0) * lead
      );
  }, [durationSeconds, lead, toLap]);

  const flown = useRef<typeof flightPath>(null);
  useLayoutEffect(
    () => () => {
      flown.current = null;
    },
    []
  );
  useLayoutEffect(() => {
    const entering = !flown.current && handoffRef?.current;
    flown.current = flightPath;
    progress.current = entering ? toRoute(entering.progress) : 0;
    bank.current = 0;
  }, [flightPath, handoffRef, toRoute]);

  useEffect(() => {
    publish();
  }, [publish, flightPath]);

  useEffect(() => () => useFlythroughPlayback.getState().reset(), []);

  // Scrubbing moves the camera directly, playing or paused.
  useEffect(
    () =>
      useFlythroughPlayback.subscribe((state) => {
        const { seekRequest, nudgeRequest } = state;
        if (seekRequest === null && nudgeRequest === null) return;
        if (returning) return;
        motion.current = null;
        if (seekRequest !== null) progress.current = toRoute(seekRequest);
        if (nudgeRequest !== null && durationSeconds) {
          const next = progress.current + nudgeRequest / durationSeconds;
          progress.current = flightPath?.closed
            ? THREE.MathUtils.euclideanModulo(next, 1)
            : THREE.MathUtils.clamp(next, 0, 1);
        }
        state.clearSeek();
        applyPose(0);
        publish();
        refresh();
      }),
    [
      applyPose,
      durationSeconds,
      flightPath,
      publish,
      refresh,
      returning,
      toRoute,
    ]
  );

  // A change of direction always starts at the currently displayed pose.
  useLayoutEffect(() => {
    const saved = orbit.current;
    if (!saved) return;
    const entering = returning ? null : handoffRef?.current;
    if (!returning) {
      if (!entering) progress.current = 0;
      bank.current = 0;
    }
    if (entering?.pose) {
      motion.current = {
        from: entering.pose,
        to: saved,
        elapsed: 0,
        duration: 0,
        overlap: 0,
        followsRoute: true,
        live: true,
      };
      return;
    }
    const from = cameraPose(camera);
    // An interrupted approach is still between the orbit and the route.
    // Continue from the visible pose without jumping ahead to the drone.
    const followsRoute = !returning || !motion.current;
    motion.current = {
      from,
      to: saved,
      elapsed: 0,
      duration: 0,
      overlap: 0,
      followsRoute,
    };
  }, [camera, handoffRef, returning]);

  // Retarget an approach when FPV settings change, including while paused.
  useLayoutEffect(() => {
    const move = motion.current;
    if (!returning) {
      applyPose(0);
      if (move) move.to = cameraPose(camera);
    }
    if (!move) return;
    if (move.duration === 0) {
      const distance = move.from.position.distanceTo(move.to.position);
      if (
        typeof window === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        (returning &&
          distance < 0.001 &&
          move.from.quaternion.angleTo(move.to.quaternion) < 0.001)
      ) {
        motion.current = null;
        restorePose(camera, move.to);
        if (returning) onReturned?.();
        return;
      }
      if (move.live) {
        move.duration = CAMERA_BLEND_SECONDS;
        blendCamera(camera, move.from, move.to, 0, 0);
        return;
      }
      const duration = THREE.MathUtils.clamp(
        0.65 + Math.sqrt(distance) * 0.08,
        0.65,
        1.4
      );
      move.duration = duration * 1.4;
      if (move.followsRoute && durationSeconds) {
        // Keep the first gates in view even on short tracks or at high speed.
        move.overlap = Math.min(
          move.duration * 0.22,
          2.4 / settings.speedMps,
          durationSeconds * 0.2
        );
      }
    }
    blendCamera(
      camera,
      move.from,
      move.to,
      move.elapsed / move.duration,
      move.live ? 0 : undefined
    );
  }, [
    applyPose,
    camera,
    returning,
    onReturned,
    durationSeconds,
    settings.speedMps,
  ]);

  useEffect(() => {
    if (!flightPath) onUnavailable();
    else if (playing && progress.current >= 1) {
      progress.current = 0;
      publish();
    }
  }, [flightPath, playing, onUnavailable, publish]);

  function advanceFlight(seconds: number) {
    if (!playing || !flightPath || seconds <= 0) return;
    if (useFlythroughPlayback.getState().scrubbing) return;
    const delta = seconds * rate;
    progress.current = advanceFpvProgress(
      progress.current,
      delta,
      flightPath.playbackLength,
      settings.speedMps,
      flightPath.closed
    );
    applyPose(delta);
    playhead.progress = toLap(progress.current);
    // The short coast is visual only. Do not publish a finish or restart playback.
    if (returning) return;
    sincePublish.current += delta;
    const finished = !flightPath.closed && progress.current >= 1;
    if (finished || sincePublish.current >= PUBLISH_INTERVAL_SECONDS) publish();
    if (finished) onFinish();
  }

  const spy = useMemo(
    () => new THREE.PerspectiveCamera(settings.fov, 16 / 9, 0.1, 500),
    [settings.fov]
  );
  const frame = useRef(0);
  useFrame((_, delta) => {
    if (video) return;
    if (
      flightPath &&
      !returning &&
      (paused || ++frame.current % 2 === 0) &&
      scene instanceof THREE.Scene
    ) {
      const drawn = drawNextPreview(
        gl,
        scene,
        spy,
        size,
        (preview) => {
          const pose = flightPath.poseAt(toRoute(preview.at()), 0, 0, settings);
          spy.position.copy(pose.position);
          spy.up.copy(pose.up);
          spy.lookAt(pose.lookTarget);
        },
        paused
      );
      if (drawn && paused) invalidate();
    }
    const move = motion.current;
    if (!move) {
      if (!returning) advanceFlight(delta);
      return;
    }
    const { duration, overlap, elapsed } = move;
    if (paused) invalidate();
    move.elapsed += Math.min(delta, 0.08);
    if (move.live) {
      advanceFlight(delta);
      if (motion.current !== move) return;
      if (playing) move.to = cameraPose(camera);
    } else if (playing && flightPath && overlap > 0) {
      // Read the same easing curve backwards on exit. The camera keeps its
      // flight speed at the handoff, then gradually leaves the route.
      const before = returning ? duration - move.elapsed : elapsed;
      const after = returning ? duration - elapsed : move.elapsed;
      const flightDelta =
        routeTime(after, duration, overlap) -
        routeTime(before, duration, overlap);
      if (flightDelta > 0) {
        advanceFlight(flightDelta);
        if (returning) move.from = cameraPose(camera);
        else move.to = cameraPose(camera);
      }
    }
    if (move.elapsed >= duration) {
      motion.current = null;
      restorePose(camera, move.to);
      if (returning) onReturned?.();
    } else {
      blendCamera(
        camera,
        move.from,
        move.to,
        move.elapsed / duration,
        move.live ? 0 : undefined
      );
    }
  });

  useEffect(() => {
    if (
      !video ||
      !flightPath ||
      !durationSeconds ||
      !(camera instanceof THREE.PerspectiveCamera)
    )
      return;
    const abort = new AbortController();
    const { signal } = abort;
    const before = progress.current;
    motion.current = null;
    bank.current = 0;
    void import("@/lib/export/exportRace")
      .then(({ exportLap }) =>
        exportLap({
          gl,
          camera,
          video,
          duration: durationSeconds,
          filename: "trackdraw-fpv.mp4",
          render: (seconds) => {
            progress.current = Math.min(1, seconds / durationSeconds);
            applyPose(1 / video.fps);
            playhead.progress = toLap(progress.current);
            gl.render(scene, camera);
          },
          progress: (value) => onProgress?.(value),
          signal,
        })
      )
      .then(() => {
        if (!signal.aborted) onProgress?.(null);
      })
      .catch(() => {
        if (!signal.aborted) onProgress?.(-1);
      });
    return () => {
      abort.abort();
      progress.current = before;
      applyPose(0);
      playhead.progress = toLap(before);
    };
  }, [
    applyPose,
    camera,
    durationSeconds,
    flightPath,
    gl,
    onProgress,
    scene,
    toLap,
    video,
  ]);
  return null;
}
