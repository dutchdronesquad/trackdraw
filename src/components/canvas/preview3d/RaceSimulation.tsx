import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useReducedMotion } from "framer-motion";
import { PerspectiveCamera } from "three";
import { useTranslations } from "use-intl";
import { useFlythroughPlayback } from "@/store/flythrough-playback";
import { raceObstacles } from "@/lib/track/race-obstacles";
import type { Race } from "@/lib/track/race-simulation";
import { raceColors } from "@/lib/track/race-simulation";
import { frameRace, type RaceView } from "./race-camera";
import { useEditor } from "@/store/editor";
import { gridDistance, planRaceShots, raceIntroSeconds } from "./race-director";
import { RaceGuide } from "./RaceGuide";
import { createRacer } from "./race-model";

export type Simulation = {
  race: Race;
  count: number;
  rate: number;
  trails: boolean;
  view: RaceView;
  playing: boolean;
  restart: number;
  exporting: boolean;
};

export function RaceSimulation({
  simulation,
  reduced,
  onFinish,
  onBlocked,
  onProgress,
}: {
  simulation: Simulation;
  reduced: boolean;
  onFinish: () => void;
  onBlocked: (blocked: boolean) => void;
  onProgress: (value: number | null) => void;
}) {
  const { race, count, trails, view, playing, restart, exporting } = simulation;
  const { camera, scene, gl } = useThree();
  const blocked = useRef(false);
  useLayoutEffect(() => {
    blocked.current = !race.prepare(raceObstacles(scene));
    onBlocked(blocked.current);
  }, [race, scene, onBlocked]);
  const follow = view !== "orbit";
  const field = useEditor((state) => state.track.design.field);
  const shots = useMemo(
    () => (view === "director" ? planRaceShots(race, field) : null),
    [race, view, field]
  );
  useLayoutEffect(() => {
    if (!shots || !(camera instanceof PerspectiveCamera)) return;
    const fov = camera.fov;
    return () => {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    };
  }, [camera, shots]);
  const opening = shots ? raceIntroSeconds : 0;
  const reduceMotion = useReducedMotion();
  const strength = useRef(Number(trails));
  const rate = useRef(simulation.rate);
  const time = useRef(0);
  const lastPublish = useRef(-1);
  const duration = race.duration;
  useEffect(() => () => useFlythroughPlayback.getState().reset(), []);
  const t = useTranslations("editor.preview3dOverlay");
  const label = t("race.title");
  const racers = useMemo(
    () =>
      raceColors.slice(0, count).map((color) => createRacer(color, reduced)),
    [count, reduced]
  );
  useEffect(() => () => racers.forEach((racer) => racer.dispose()), [racers]);
  useLayoutEffect(() => {
    time.current = -raceIntroSeconds - (race.takeoff?.duration ?? 0);
    lastPublish.current = -1;
    useFlythroughPlayback.getState().reset();
  }, [race, restart]);
  useLayoutEffect(() => {
    lastPublish.current = -Infinity;
  }, [opening]);
  // Keep the user's external view while switching into and out of chase.
  useLayoutEffect(() => {
    if (!follow) return;
    const position = camera.position.clone(),
      rotation = camera.quaternion.clone(),
      up = camera.up.clone();
    return () => {
      camera.position.copy(position);
      camera.quaternion.copy(rotation);
      camera.up.copy(up);
    };
  }, [camera, follow]);
  const draw = useCallback(
    (seconds: number, trailStrength = Number(trails)) => {
      if (follow) frameRace(camera, race, seconds, count, shots);
      racers.forEach((racer, index) =>
        racer.draw(
          race,
          shots || race.takeoff
            ? gridDistance(race, seconds, index, count)
            : race.distanceAt(seconds, index, count),
          trails,
          camera,
          seconds,
          index,
          trailStrength
        )
      );
    },
    [camera, count, follow, race, racers, shots, trails]
  );
  useFrame((_, delta) => {
    if (blocked.current) {
      racers.forEach((racer) => racer.draw(race, null, false, camera));
      return;
    }
    if (exporting) return;
    // These controls affect live playback only. Export always samples the
    // selected end state, independent of the most recent preview frame.
    const step = reduceMotion ? 1 : delta / 0.18;
    strength.current = trails
      ? Math.min(1, strength.current + step)
      : Math.max(0, strength.current - step);
    rate.current +=
      (simulation.rate - rate.current) *
      (reduceMotion || !playing ? 1 : 1 - Math.exp(-delta * 18));
    // A view change may skip the opening, but must never restart the lap.
    const intro = opening + (race.takeoff?.duration ?? 0);
    time.current = Math.max(-intro, time.current);
    const timeline = useFlythroughPlayback.getState();
    const lap = race.closed
      ? Math.floor(Math.max(0, time.current) / duration)
      : 0;
    const lead = lap === 0 ? intro : 0;
    if (timeline.seekRequest !== null) {
      time.current =
        lap * duration -
        lead +
        Math.min(race.closed ? 0.999999 : 1, timeline.seekRequest) *
          (duration + lead);
      timeline.clearSeek();
      lastPublish.current = -1;
    } else if (playing) {
      time.current += delta * rate.current;
      if (!race.closed && time.current >= race.duration) {
        time.current = race.duration;
        onFinish();
      }
    }
    if (
      Math.abs(time.current - lastPublish.current) >= 0.09 ||
      (!race.closed &&
        time.current === duration &&
        lastPublish.current !== duration)
    ) {
      lastPublish.current = time.current;
      const first = time.current < duration || !race.closed;
      const span = duration + (first ? intro : 0);
      timeline.publish(
        first
          ? (time.current + intro) / span
          : (time.current % duration) / duration,
        span
      );
    }
    draw(time.current, strength.current);
  });
  useEffect(() => {
    if (!exporting || blocked.current) return;
    const intro = opening + (race.takeoff?.duration ?? 0);
    const abort = new AbortController();
    const signal = abort.signal;
    void import("@/lib/export/exportRace")
      .then(({ exportRace }) =>
        exportRace(
          gl.domElement,
          race.duration + intro,
          label,
          (seconds) => {
            draw(seconds - intro);
            gl.render(scene, camera);
          },
          onProgress,
          signal,
          reduced ? 30 : 60
        )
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
    draw,
    exporting,
    gl,
    opening,
    label,
    onProgress,
    race,
    reduced,
    scene,
  ]);
  return (
    <>
      <RaceGuide race={race} />
      {racers.map((racer, i) => (
        <primitive key={i} object={racer.group} />
      ))}
    </>
  );
}
