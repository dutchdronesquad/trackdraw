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
import { createRacer } from "./race-model";

export type Simulation = {
  race: Race;
  count: number;
  trails: boolean;
  follow: boolean;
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
  const { race, count, trails, follow, playing, restart, exporting } =
    simulation;
  const { camera, scene, gl } = useThree();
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
    (seconds: number) => {
      if (follow) {
        const distance = race.distanceAt(seconds, 0) ?? race.length;
        const { position, forward, up } = race.pose(distance);
        camera.position
          .copy(position)
          .addScaledVector(forward, -2.5)
          .addScaledVector(up, 0.88);
        camera.position.setY(Math.max(0.15, camera.position.y));
        camera.up.copy(up);
        camera.lookAt(position.addScaledVector(forward, 0.8));
      }
      racers.forEach((racer, index) =>
        racer.draw(race, race.distanceAt(seconds, index), trails, camera)
      );
    },
    [camera, follow, race, racers, trails]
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
          signal
        )
      )
      .then(() => {
        if (!signal.aborted) onProgress(null);
      })
      .catch(() => {
        if (!signal.aborted) onProgress(-1);
      });
    return () => abort.abort();
  }, [camera, count, draw, exporting, gl, label, onProgress, race, scene]);
  return (
    <>
      {racers.map((racer, i) => (
        <primitive key={i} object={racer.group} />
      ))}
    </>
  );
}
