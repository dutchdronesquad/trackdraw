import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useTranslations } from "use-intl";
import { useFlythroughPlayback } from "@/store/flythrough-playback";
import { raceObstacles } from "@/lib/track/race-obstacles";
import type { Race } from "@/lib/track/race-simulation";
import { raceColors } from "@/lib/track/race-simulation";
import {
  cinematicTime,
  frameRace,
  planRaceShots,
  type RaceView,
} from "./race-camera";
import { createLapTrace, createRacer } from "./race-model";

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
  const shots = useMemo(
    () => (view === "director" ? planRaceShots(race) : null),
    [race, view]
  );
  const trace = useMemo(
    () => (shots && trails ? createLapTrace(race, reduced) : null),
    [race, reduced, shots, trails]
  );
  useEffect(() => () => trace?.dispose(), [trace]);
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
    time.current = 0;
    lastPublish.current = -1;
    useFlythroughPlayback.getState().reset();
  }, [race, restart]);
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
    (time: number) => {
      const seconds =
        shots && count === 3 ? cinematicTime(race, time, shots) : time;
      if (follow) {
        const progress = frameRace(camera, race, seconds, count, shots);
        trace?.draw(progress);
      }
      racers.forEach((racer, index) =>
        racer.draw(
          race,
          race.distanceAt(seconds, index, count),
          trails,
          camera,
          seconds,
          index
        )
      );
    },
    [camera, count, follow, race, racers, shots, trace, trails]
  );
  useFrame((_, delta) => {
    if (blocked.current) {
      racers.forEach((racer) => racer.draw(race, null, false, camera));
      trace?.draw(0);
      return;
    }
    if (exporting) return;
    const timeline = useFlythroughPlayback.getState();
    if (timeline.seekRequest !== null) {
      const lap = race.closed ? Math.floor(time.current / duration) : 0;
      time.current =
        (lap + Math.min(race.closed ? 0.999999 : 1, timeline.seekRequest)) *
        duration;
      timeline.clearSeek();
      lastPublish.current = -1;
    } else if (playing) {
      time.current += delta * simulation.rate;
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
      const progress = time.current / duration;
      timeline.publish(race.closed ? progress % 1 : progress, duration);
    }
    draw(time.current);
  });
  useEffect(() => {
    if (!exporting || blocked.current) return;
    const abort = new AbortController();
    const signal = abort.signal;
    void import("@/lib/export/exportRace")
      .then(({ exportRace }) =>
        exportRace(
          gl.domElement,
          race.duration,
          label,
          (seconds) => {
            draw(seconds);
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
  }, [camera, draw, exporting, gl, label, onProgress, race, reduced, scene]);
  return (
    <>
      {trace && <primitive object={trace.mesh} />}
      {racers.map((racer, i) => (
        <primitive key={i} object={racer.group} />
      ))}
    </>
  );
}
