import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { useTranslations } from "use-intl";
import {
  fitPerspectiveBounds,
  PRESENTATION_FOV,
  type CameraFrame,
} from "@/lib/track/camera-framing";
import type { LapVideo } from "@/lib/export/exportRace";
import { raceObstacles } from "@/lib/track/race-obstacles";
import type { Race } from "@/lib/track/race-simulation";
import { raceColors } from "@/lib/track/race-simulation";
import type { Shape } from "@/lib/types";
import { useEditor } from "@/store/editor";
import { playhead, useFlythroughPlayback } from "@/store/flythrough-playback";
import {
  blendFrom,
  CAMERA_BLEND_SECONDS,
  cameraPose,
  orbitFrameFrom,
  prefersReducedMotion,
  restorePose,
  setFov,
  type CameraPose,
} from "./camera-pose";
import { drawNextPreview, usePausedFrames } from "./fly-player/previews";
import { getCourseFramingBounds } from "./framing-bounds";
import { frameRace, type FlyCamera, type RaceView } from "./race-camera";
import {
  gridDistance,
  raceIntroSeconds,
  type planRaceShots,
} from "./race-director";
import { RaceGuide } from "./RaceGuide";
import { createRacer } from "./race-model";

/** Where another camera left off, so a switch keeps your place on the track. */
export type Handoff = { pose: CameraPose | null; progress: number };

export type Simulation = {
  race: Race;
  shots: ReturnType<typeof planRaceShots>;
  lineId: string;
  count: number;
  rate: number;
  trails: boolean;
  guide: boolean;
  view: RaceView;
  playing: boolean;
  restart: number;
  video: LapVideo | null;
};

const FOLLOW_FOV = 56;
const TOP_DIRECTION = new THREE.Vector3(0, 1, 0.002).normalize();
const EXPORT_NAME = "trackdraw-race-simulation.mp4";

export function RaceSimulation({
  simulation,
  shapes,
  reduced,
  handoffRef,
  takeoverRef,
  grabRef,
  onFinish,
  onBlocked,
  onProgress,
}: {
  simulation: Simulation;
  shapes: readonly Shape[];
  reduced: boolean;
  handoffRef: RefObject<Handoff | null>;
  takeoverRef: RefObject<CameraFrame | null>;
  /** The drag that took the camera, passed on to the orbit controls. */
  grabRef: RefObject<PointerEventInit | null>;
  onFinish: () => void;
  onBlocked: (blocked: boolean, race: Race) => void;
  onProgress: (value: number | null) => void;
}) {
  const { race, shots, lineId, count, trails, view, playing, restart, video } =
    simulation;
  const { camera, scene, gl, size, invalidate } = useThree();
  const paused = !playing && !video;
  const refresh = usePausedFrames(paused, invalidate);
  useEffect(() => refresh(), [refresh, view, count, race, trails, restart]);
  useEffect(() => {
    if (!paused) return;
    return useFlythroughPlayback.subscribe(({ seekRequest, nudgeRequest }) => {
      if (seekRequest !== null || nudgeRequest !== null) refresh();
    });
  }, [paused, refresh]);
  const field = useEditor((state) => state.track.design.field);
  const location = useEditor((state) => state.track.design.location?.id);
  const bounds = useMemo(
    () => getCourseFramingBounds(shapes, field, location),
    [shapes, field, location]
  );
  const blocked = useRef(false);
  useLayoutEffect(() => {
    blocked.current = !race.prepare(raceObstacles(scene));
    onBlocked(blocked.current, race);
  }, [race, scene, onBlocked]);

  const reduceMotion = useReducedMotion();
  const strength = useRef(Number(trails));
  const rate = useRef(simulation.rate);
  const time = useRef(0);
  const lastPublish = useRef(-Infinity);
  const duration = race.duration;
  const label = useTranslations("editor.preview3dOverlay")("race.title");
  const racers = useMemo(
    () =>
      raceColors.slice(0, count).map((color) => createRacer(color, reduced)),
    [count, reduced]
  );
  useEffect(() => () => racers.forEach((racer) => racer.dispose()), [racers]);
  useEffect(() => () => useFlythroughPlayback.getState().reset(), []);

  // Only the director flies in from above. The grid launch belongs to every view.
  const openingOf = useCallback(
    (id: FlyCamera) =>
      (id === "director" ? raceIntroSeconds : 0) +
      (race.takeoff?.duration ?? 0),
    [race]
  );
  const timeAt = useCallback(
    (progress: number, id: FlyCamera, lap = 0) =>
      progress < 0
        ? progress * openingOf(id)
        : (lap + Math.min(progress, race.closed ? 0.999999 : 1)) * duration,
    [duration, openingOf, race]
  );

  // A new speed keeps your place in the lap. Another line starts from the grid.
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
    lastPublish.current = -Infinity;
  }, [view]);
  const started = useRef<{ lineId: string; restart: number } | null>(null);
  useLayoutEffect(
    () => () => {
      started.current = null;
    },
    []
  );
  useLayoutEffect(() => {
    const previous = started.current;
    const keep = previous?.lineId === lineId && previous.restart === restart;
    const progress = !previous
      ? handoffRef.current?.progress
      : keep
        ? playhead.progress
        : undefined;
    const { lap } = useFlythroughPlayback.getState();
    started.current = { lineId, restart };
    time.current =
      progress === undefined
        ? -Infinity
        : timeAt(progress, viewRef.current, keep ? lap : 0);
    lastPublish.current = -Infinity;
  }, [handoffRef, lineId, restart, timeAt]);

  // The simulation borrows the camera and hands the Studio view back untouched.
  const shown = useRef<CameraPose | null>(null);
  const blend = useRef<{ from: CameraPose; elapsed: number } | null>(null);
  useLayoutEffect(() => {
    const studio = cameraPose(camera);
    shown.current = handoffRef.current?.pose ?? null;
    return () => {
      restorePose(camera, studio);
      shown.current = null;
      blend.current = null;
    };
  }, [camera, handoffRef]);
  useLayoutEffect(() => {
    const from = shown.current;
    if (!from) return;
    blend.current = prefersReducedMotion() ? null : { from, elapsed: 0 };
    // Free orbit takes over exactly where the last camera stood.
    if (view === "orbit") takeoverRef.current = orbitFrameFrom(from);
  }, [view, takeoverRef]);

  const place = useCallback(
    (target: THREE.Camera, id: FlyCamera, seconds: number) => {
      if (id === "director") frameRace(target, race, seconds, count, shots);
      else if (id === "follow") {
        setFov(target, FOLLOW_FOV);
        frameRace(target, race, seconds, count, null);
      } else if (id === "top" && target instanceof THREE.PerspectiveCamera) {
        setFov(target, PRESENTATION_FOV);
        const frame = fitPerspectiveBounds(
          bounds,
          { fov: PRESENTATION_FOV, aspect: target.aspect },
          {
            direction: TOP_DIRECTION,
            visibleHeight: 0.9,
            visibleWidth: 0.94,
          }
        );
        target.up.set(0, 1, 0);
        target.position.copy(frame.position);
        target.lookAt(frame.target);
      } else if (target !== camera && shown.current) {
        restorePose(target, shown.current);
      } else {
        target.up.set(0, 1, 0);
        setFov(target, PRESENTATION_FOV);
      }
    },
    [bounds, camera, count, race, shots]
  );
  const drawRacers = useCallback(
    (
      eye: THREE.Camera,
      id: FlyCamera,
      seconds: number,
      trailStrength = Number(trails)
    ) =>
      racers.forEach((racer, index) =>
        racer.draw(
          race,
          id === "director" || race.takeoff
            ? gridDistance(race, seconds, index, count)
            : race.distanceAt(Math.max(0, seconds), index, count),
          trails,
          eye,
          seconds,
          index,
          trailStrength
        )
      ),
    [count, race, racers, trails]
  );

  const spy = useMemo(
    () => new THREE.PerspectiveCamera(PRESENTATION_FOV, 16 / 9, 0.1, 500),
    []
  );
  const frame = useRef(0);
  const cadence = useRef(1 / 30);
  useFrame((_, delta) => {
    if (blocked.current) {
      racers.forEach((racer) => racer.draw(race, null, false, camera));
      return;
    }
    if (video) return;
    // These controls affect live playback only. Export always samples the
    // selected end state, independent of the most recent preview frame.
    // A cold shader or a suspended tab can cost hundreds of milliseconds.
    // Skip the stall, while adapting to a sustained lower frame rate.
    const limit = Math.max(1 / 20, cadence.current * 2);
    cadence.current += (Math.min(delta, 0.2) - cadence.current) * 0.1;
    if (view === "director") delta = Math.min(delta, limit);
    const step = reduceMotion ? 1 : delta / 0.18;
    strength.current = trails
      ? Math.min(1, strength.current + step)
      : Math.max(0, strength.current - step);
    rate.current +=
      (simulation.rate - rate.current) *
      (reduceMotion || !playing ? 1 : 1 - Math.exp(-delta * 18));
    // A view change may skip the opening, but must never restart the lap.
    const opening = openingOf(view);
    const last = race.closed ? Infinity : duration;
    time.current = Math.max(-opening, time.current);
    const timeline = useFlythroughPlayback.getState();
    const lap = race.closed
      ? Math.floor(Math.max(0, time.current) / duration)
      : 0;
    if (timeline.seekRequest !== null || timeline.nudgeRequest !== null) {
      if (timeline.seekRequest !== null)
        time.current = timeAt(timeline.seekRequest, view, lap);
      time.current = THREE.MathUtils.clamp(
        time.current + (timeline.nudgeRequest ?? 0),
        -opening,
        last
      );
      timeline.clearSeek();
      lastPublish.current = -Infinity;
    } else if (playing && !timeline.scrubbing) {
      time.current += delta * rate.current;
      if (time.current >= last) {
        time.current = last;
        onFinish();
      }
    }
    const now = time.current;
    const current = race.closed ? Math.floor(Math.max(0, now) / duration) : 0;
    const progress =
      now < 0 ? now / opening : (now - current * duration) / duration;
    playhead.progress = progress;
    if (
      Math.abs(now - lastPublish.current) >= 0.09 ||
      (now === last && lastPublish.current !== last)
    ) {
      lastPublish.current = now;
      timeline.publish(progress, duration, opening, current);
    }

    if (
      (paused || ++frame.current % 2 === 0) &&
      scene instanceof THREE.Scene &&
      shown.current
    ) {
      const drawn = drawNextPreview(
        gl,
        scene,
        spy,
        size,
        (preview) => {
          const seconds = Math.max(
            -openingOf(preview.camera),
            timeAt(preview.at(), preview.camera, current)
          );
          place(spy, preview.camera, seconds);
          drawRacers(spy, preview.camera, seconds);
        },
        paused
      );
      if (drawn && paused) invalidate();
    }

    place(camera, view, now);
    const move = blend.current;
    if (move) {
      move.elapsed += Math.min(delta, 0.08);
      if (move.elapsed >= CAMERA_BLEND_SECONDS) blend.current = null;
      else
        blendFrom(
          camera,
          move.from,
          move.elapsed / CAMERA_BLEND_SECONDS,
          view === "orbit"
        );
    }
    drawRacers(camera, view, now, strength.current);
    shown.current = cameraPose(camera);
    if (paused && (blend.current || strength.current !== Number(trails)))
      invalidate();

    // Share a small frame budget between the pilots and the director. Never
    // plan another lap for a paused preview, a scrub, an export or an open line.
    if (race.closed && playing && !timeline.scrubbing && progress > 0.1) {
      const until = performance.now() + 1.5;
      const ready = count === 1 || race.prepareNextLap(current, until);
      if (ready && view === "director")
        shots.prepareNextLap(current, count, until);
    }

    // The pointer is already down when a drag takes the camera. Give the
    // orbit controls the press they missed, once they hold the new pose.
    if (grabRef.current && view === "orbit" && !takeoverRef.current) {
      const press = grabRef.current;
      grabRef.current = null;
      gl.domElement.dispatchEvent(new PointerEvent("pointerdown", press));
    }
  });

  useEffect(() => {
    if (
      !video ||
      blocked.current ||
      !(camera instanceof THREE.PerspectiveCamera)
    )
      return;
    const opening = openingOf(view);
    const abort = new AbortController();
    const { signal } = abort;
    // A wide video of a free view crops it, like the frame on the scene shows.
    const zoom =
      view === "orbit"
        ? Math.max(1, video.width / video.height / camera.aspect)
        : 1;
    void import("@/lib/export/exportRace")
      .then(({ exportLap }) =>
        exportLap({
          gl,
          camera,
          video,
          duration: duration + opening,
          label,
          filename: EXPORT_NAME,
          render: (seconds) => {
            const at = seconds - opening;
            if (camera.zoom !== zoom) {
              camera.zoom = zoom;
              camera.updateProjectionMatrix();
            }
            if (view !== "orbit") place(camera, view, at);
            drawRacers(camera, view, at);
            playhead.progress = at < 0 ? at / opening : at / duration;
            gl.render(scene, camera);
          },
          progress: onProgress,
          signal,
        })
      )
      .then(() => {
        if (!signal.aborted) onProgress(null);
      })
      .catch(() => {
        if (!signal.aborted) onProgress(-1);
      });
    return () => abort.abort();
  }, [
    camera,
    drawRacers,
    duration,
    gl,
    label,
    onProgress,
    openingOf,
    place,
    scene,
    video,
    view,
  ]);
  return (
    <>
      {simulation.guide && <RaceGuide race={race} />}
      {racers.map((racer, i) => (
        <primitive key={i} object={racer.group} />
      ))}
    </>
  );
}
