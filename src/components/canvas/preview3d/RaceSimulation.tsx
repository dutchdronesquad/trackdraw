import { useFrame, useThree } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useTranslations } from "use-intl";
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
  onProgress,
}: {
  simulation: Simulation;
  reduced: boolean;
  onFinish: () => void;
  onProgress: (value: number | null) => void;
}) {
  const { race, count, trails, view, playing, restart, exporting } = simulation;
  const { camera, scene, gl } = useThree();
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
    if (exporting) return;
    if (playing) {
      time.current += delta;
      if (!race.closed && time.current >= race.duration(count)) {
        time.current = race.duration(count);
        onFinish();
      }
    }
    draw(time.current);
  });
  useEffect(() => {
    if (!exporting) return;
    const abort = new AbortController();
    const signal = abort.signal;
    void import("@/lib/export/exportRace")
      .then(({ exportRace }) =>
        exportRace(
          gl.domElement,
          race.duration(count),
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
  }, [
    camera,
    count,
    draw,
    exporting,
    gl,
    label,
    onProgress,
    race,
    reduced,
    scene,
  ]);
  return (
    <>
      {trace && <primitive object={trace.mesh} />}
      {racers.map((racer, i) => (
        <primitive key={i} object={racer.group} />
      ))}
    </>
  );
}
