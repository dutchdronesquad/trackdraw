import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import * as THREE from "three";
import { createFpvFlightPath } from "@/lib/track/fpvCamera";
import { advanceFpvProgress, type FpvSettings } from "@/lib/track/fpv-settings";
import type { PolylineShape, Shape } from "@/lib/types";
import { useFlythroughPlayback } from "@/store/flythrough-playback";

/** Progress updates for the controls; the camera itself still moves every frame. */
const PUBLISH_INTERVAL_SECONDS = 0.1;

function cameraPose(camera: THREE.Camera) {
  return {
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    up: camera.up.clone(),
    fov: camera instanceof THREE.PerspectiveCamera ? camera.fov : 0,
  };
}

type Pose = ReturnType<typeof cameraPose>;

function setFov(camera: THREE.Camera, fov: number) {
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function restore(camera: THREE.Camera, pose: Pose) {
  camera.position.copy(pose.position);
  camera.quaternion.copy(pose.quaternion);
  camera.up.copy(pose.up);
  setFov(camera, pose.fov);
}

function blendCamera(
  camera: THREE.Camera,
  from: Pose,
  to: Pose,
  fraction: number
) {
  const t = THREE.MathUtils.smootherstep(fraction, 0, 1);
  camera.position.lerpVectors(from.position, to.position, t);
  // Stay higher through the middle of the approach and rise early on the way back.
  camera.position.y +=
    Math.abs(from.position.y - to.position.y) * 0.8 * t * (1 - t);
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
  onFinish,
  onUnavailable,
}: {
  returning?: boolean;
  onReturned?: () => void;
  shapes: Shape[];
  playing: boolean;
  settings: FpvSettings;
  onFinish: () => void;
  onUnavailable: () => void;
}) {
  const { camera } = useThree();
  const orbit = useRef<Pose | null>(null);
  const motion = useRef<{
    from: Pose;
    to: Pose;
    elapsed: number;
    duration: number;
  } | null>(null);
  const progress = useRef(0);
  const bank = useRef(0);
  const sincePublish = useRef(0);
  const route = shapes.find(
    (shape): shape is PolylineShape =>
      shape.kind === "polyline" && shape.points.length >= 2
  );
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
      restore(camera, saved);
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
  const publish = useCallback(() => {
    sincePublish.current = 0;
    useFlythroughPlayback.getState().publish(progress.current, durationSeconds);
  }, [durationSeconds]);

  useLayoutEffect(() => {
    progress.current = 0;
    bank.current = 0;
  }, [flightPath]);

  useEffect(() => {
    publish();
  }, [publish, flightPath]);

  useEffect(() => () => useFlythroughPlayback.getState().reset(), []);

  // Scrubbing moves the camera directly, playing or paused.
  useEffect(
    () =>
      useFlythroughPlayback.subscribe((state) => {
        if (state.seekRequest === null) return;
        if (returning) return;
        motion.current = null;
        progress.current = state.seekRequest;
        state.clearSeek();
        applyPose(0);
        publish();
      }),
    [applyPose, publish, returning]
  );

  // A change of direction always starts at the currently displayed pose.
  useLayoutEffect(() => {
    const saved = orbit.current;
    if (!saved) return;
    if (!returning) {
      progress.current = 0;
      bank.current = 0;
    }
    const from = cameraPose(camera);
    motion.current = { from, to: saved, elapsed: 0, duration: 0 };
  }, [camera, returning]);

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
        restore(camera, move.to);
        if (returning) onReturned?.();
        return;
      }
      move.duration = THREE.MathUtils.clamp(
        0.65 + Math.sqrt(distance) * 0.08,
        0.65,
        1.4
      );
    }
    blendCamera(camera, move.from, move.to, move.elapsed / move.duration);
  }, [applyPose, camera, returning, onReturned]);

  useEffect(() => {
    if (!flightPath) onUnavailable();
    else if (playing && progress.current >= 1) {
      progress.current = 0;
      publish();
    }
  }, [flightPath, playing, onUnavailable, publish]);

  useFrame((_, delta) => {
    const move = motion.current;
    if (move) {
      move.elapsed += Math.min(delta, 0.08);
      if (move.elapsed >= move.duration) {
        motion.current = null;
        restore(camera, move.to);
        if (returning) onReturned?.();
      } else {
        blendCamera(camera, move.from, move.to, move.elapsed / move.duration);
      }
      return;
    }
    if (returning || !playing || !flightPath) return;
    progress.current = advanceFpvProgress(
      progress.current,
      delta,
      flightPath.playbackLength,
      settings.speedMps,
      flightPath.closed
    );
    applyPose(delta);
    sincePublish.current += delta;
    const finished = !flightPath.closed && progress.current >= 1;
    if (finished || sincePublish.current >= PUBLISH_INTERVAL_SECONDS) publish();
    if (finished) onFinish();
  });
  return null;
}
