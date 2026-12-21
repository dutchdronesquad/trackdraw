import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import type { CameraTransition } from "./usePreviewTransition";
import * as THREE from "three";
import { createFpvFlightPath } from "@/lib/track/fpvCamera";
import { advanceFpvProgress, type FpvSettings } from "@/lib/track/fpv-settings";
import type { PolylineShape, Shape } from "@/lib/types";
import { useFlythroughPlayback } from "@/store/flythrough-playback";

/** Progress updates for the controls; the camera itself still moves every frame. */
const PUBLISH_INTERVAL_SECONDS = 0.1;

export function DroneCamera({
  transitionRef,
  shapes,
  playing,
  settings,
  onFinish,
  onUnavailable,
}: {
  transitionRef?: RefObject<CameraTransition | null>;
  shapes: Shape[];
  playing: boolean;
  settings: FpvSettings;
  onFinish: () => void;
  onUnavailable: () => void;
}) {
  const { camera } = useThree();
  const cameraRef = useRef(camera);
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
    cameraRef.current = camera;
    const startFade = () => transitionRef?.current?.start();
    startFade();
    const position = camera.position.clone();
    const quaternion = camera.quaternion.clone();
    const up = camera.up.clone();
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : null;
    return () => {
      startFade();
      camera.position.copy(position);
      camera.quaternion.copy(quaternion);
      camera.up.copy(up);
      if (camera instanceof THREE.PerspectiveCamera && fov !== null) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    };
  }, [camera, transitionRef]);

  useLayoutEffect(() => {
    const perspectiveCamera = cameraRef.current;
    if (perspectiveCamera instanceof THREE.PerspectiveCamera) {
      perspectiveCamera.fov = settings.fov;
      perspectiveCamera.updateProjectionMatrix();
    }
  }, [camera, settings.fov]);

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
        transitionRef?.current?.cancel();
        progress.current = state.seekRequest;
        state.clearSeek();
        applyPose(0);
        publish();
      }),
    [applyPose, publish, transitionRef]
  );

  // Settings also apply while paused. They must not restart the route.
  useLayoutEffect(() => {
    applyPose(0);
  }, [applyPose]);
  useEffect(() => {
    if (!flightPath) onUnavailable();
    else if (playing && progress.current >= 1) {
      progress.current = 0;
      publish();
    }
  }, [flightPath, playing, onUnavailable, publish]);

  useFrame((_, delta) => {
    // Hold the first pose until the course is visible, without consuming route time.
    if (!playing || !flightPath || transitionRef?.current?.active()) return;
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
