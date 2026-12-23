import {
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { Camera } from "three";
import type { LapVideo } from "@/lib/export/exportRace";
import type { CameraFrame } from "@/lib/track/camera-framing";
import { lapMarks } from "@/lib/track/lap-marks";
import {
  createRace,
  raceLineLength,
  raceColors,
  type Race,
} from "@/lib/track/race-simulation";
import type { FieldSpec, PolylineShape, Shape } from "@/lib/types";
import { playhead, useFlythroughPlayback } from "@/store/flythrough-playback";
import { cameraPose } from "../camera-pose";
import type { FlyCamera, RaceView } from "../race-camera";
import { planRaceShots } from "../race-director";
import type { Handoff, Simulation } from "../RaceSimulation";
import { useFlyThrough } from "../useFlyThrough";

export const PACK = raceColors.length;
export const RATES = [0.25, 0.5, 1, 1.5, 2];

const initial = {
  playing: false,
  rate: 1,
  view: "director" as RaceView,
  count: PACK,
  trails: true,
  guide: true,
  restart: 0,
  lineId: "",
  blocked: false,
  /** The race whose lanes are planned. Its shots are known from then on. */
  prepared: null as Race | null,
  video: null as LapVideo | null,
  rendered: 0,
  failed: false,
  /** Counts finished videos, so the player can tell done from cancelled. */
  exports: 0,
  /** The camera flew over from the other mode, so nothing has to dissolve. */
  switched: false,
};

/**
 * One player for both fly-through modes. FPV and the race keep their own
 * engine and camera; this holds what they share, and hands the place on the
 * track from one to the other.
 */
export function useFlyPlayer({
  shapes,
  field,
  speedMps,
  hasPath,
  active,
  cinematic,
  cameraRef,
}: {
  shapes: Shape[];
  field: FieldSpec;
  speedMps: number;
  hasPath: boolean;
  active: boolean;
  /** Offer the race next to FPV. Read-only viewers only fly FPV. */
  cinematic: boolean;
  cameraRef?: RefObject<Camera | null>;
}) {
  const flight = useFlyThrough(hasPath, active);
  const [racing, setRacing] = useState(false);
  const [state, set] = useState(initial);
  const patch = useCallback(
    (next: Partial<typeof initial>) => set((s) => ({ ...s, ...next })),
    []
  );
  const handoffRef = useRef<Handoff | null>(null);
  const takeoverRef = useRef<CameraFrame | null>(null);
  const grabRef = useRef<PointerEventInit | null>(null);
  if (racing && !(active && cinematic)) {
    setRacing(false);
    set(initial);
  }
  const open = racing || (flight.flyMode && !flight.returning);

  // Planning a race takes longer than a frame. Let a speed slider run ahead.
  const speed = useDeferredValue(speedMps);
  const routes = useMemo(
    () =>
      open
        ? shapes.filter(
            (shape): shape is PolylineShape =>
              shape.kind === "polyline" && shape.points.length >= 2
          )
        : [],
    [open, shapes]
  );
  const lines = useMemo(
    () =>
      routes.flatMap((route) => {
        const length = raceLineLength(route);
        return length ? [{ id: route.id, name: route.name, length }] : [];
      }),
    [routes]
  );
  const lineId = (lines.find(({ id }) => id === state.lineId) ?? lines[0])?.id;
  const line = routes.find(({ id }) => id === lineId);
  const course = useMemo(() => {
    const race = line && createRace(line, speed, shapes);
    return race
      ? {
          line,
          race,
          marks: lapMarks(race, shapes),
          shots: planRaceShots(race, field),
        }
      : null;
  }, [line, speed, shapes, field]);

  const { setPlaying: setFlying, startFlyThrough, releaseCamera } = flight;
  const playing = racing ? state.playing : flight.playing;
  const camera: FlyCamera = racing ? state.view : "fpv";

  const setPlaying = useCallback(
    (value: boolean) => {
      if (value) {
        // A finished open line starts again from the grid.
        const { durationSeconds } = useFlythroughPlayback.getState();
        if (durationSeconds !== null && playhead.progress >= 1)
          useFlythroughPlayback.getState().seek(-1);
      }
      if (racing) patch({ playing: value });
      else setFlying(value);
    },
    [patch, racing, setFlying]
  );
  const close = useCallback(() => {
    handoffRef.current = null;
    takeoverRef.current = null;
    grabRef.current = null;
    setRacing(false);
    set(initial);
    flight.stopFlyThrough();
  }, [flight]);
  const startFpv = useCallback(() => {
    handoffRef.current = null;
    setRacing(false);
    set(initial);
    startFlyThrough();
  }, [startFlyThrough]);
  const startCinematic = useCallback(() => {
    if (!cinematic) return;
    handoffRef.current = null;
    releaseCamera();
    set({ ...initial, playing: true });
    setRacing(true);
  }, [cinematic, releaseCamera]);
  const setCamera = useCallback(
    (next: FlyCamera) => {
      if (next === camera || (next !== "fpv" && !cinematic)) return;
      if (next !== "fpv" && racing) return patch({ view: next });
      const eye = cameraRef?.current;
      handoffRef.current = {
        pose: eye ? cameraPose(eye) : null,
        progress: playhead.progress,
      };
      if (next === "fpv") {
        setRacing(false);
        patch({ switched: true, playing: false });
        startFlyThrough();
        setFlying(state.playing);
      } else {
        releaseCamera();
        patch({ switched: true, view: next, playing: flight.playing });
        setRacing(true);
      }
    },
    [
      camera,
      cameraRef,
      cinematic,
      flight.playing,
      patch,
      racing,
      releaseCamera,
      setFlying,
      startFlyThrough,
      state.playing,
    ]
  );
  const restart = useCallback(() => {
    if (racing)
      set((s) => ({
        ...s,
        playing: true,
        switched: false,
        restart: s.restart + 1,
      }));
    else {
      useFlythroughPlayback.getState().seek(-1);
      setFlying(true);
    }
  }, [racing, setFlying]);
  const setLine = useCallback(
    (id: string) =>
      set((s) =>
        s.lineId === id
          ? s
          : {
              ...s,
              lineId: id,
              switched: false,
              restart: s.restart + 1,
            }
      ),
    []
  );
  const onBlocked = useCallback(
    (blocked: boolean, race: Race) =>
      set((s) => ({
        ...s,
        blocked,
        prepared: race,
        ...(blocked ? { video: null, playing: false } : {}),
      })),
    []
  );
  const onFinish = useCallback(() => patch({ playing: false }), [patch]);
  const onProgress = useCallback(
    (value: number | null) =>
      set((s) =>
        value !== null && value >= 0
          ? { ...s, rendered: value }
          : {
              ...s,
              video: null,
              rendered: 0,
              failed: value !== null,
              exports: s.exports + Number(value === null),
            }
      ),
    []
  );
  const exportVideo = useCallback(
    (video: LapVideo | null) => {
      if (video) setPlaying(false);
      patch({ video, rendered: 0, failed: false });
    },
    [patch, setPlaying]
  );

  const simulation: Simulation | null =
    racing && course
      ? {
          ...course,
          lineId: course.line.id,
          count: state.count,
          rate: state.rate,
          trails: state.trails,
          guide: state.guide,
          view: state.view,
          playing: state.playing,
          restart: state.restart,
          video: state.video,
        }
      : null;
  return {
    ...state,
    flight,
    open,
    racing,
    cinematic,
    camera,
    playing,
    lines,
    course,
    /** Why the race can't fly, if it can't. */
    problem: !racing
      ? null
      : !course
        ? ("empty" as const)
        : state.blocked
          ? ("blocked" as const)
          : null,
    simulation,
    handoffRef,
    takeoverRef,
    grabRef,
    patch,
    setPlaying,
    setCamera,
    setLine,
    restart,
    startFpv,
    startCinematic,
    close,
    onBlocked,
    onFinish,
    onProgress,
    exportVideo,
  };
}
export type FlyPlayerState = ReturnType<typeof useFlyPlayer>;
