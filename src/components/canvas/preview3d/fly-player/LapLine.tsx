import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { type LapMark } from "@/lib/track/lap-marks";
import { raceLinePalette } from "@/lib/track/race-line-color";
import type { Race } from "@/lib/track/race-simulation";
import type { PolylineShape } from "@/lib/types";
import {
  formatFlythroughTime,
  playhead,
  useFlythroughPlayback,
} from "@/store/flythrough-playback";
import type { ShotName } from "../race-director";
import { s, useFly } from "./context";
import { showPreview } from "./previews";

/** Follow the live clock, waking only for input while paused. */
function useTick(tick: () => void, visible = true) {
  const { player } = useFly();
  const running = player.playing || !!player.video;
  const latest = useRef(tick);
  useEffect(() => {
    latest.current = tick;
    if (!running && visible) tick();
  });
  useEffect(() => {
    if (!visible) return;
    if (!running) {
      return useFlythroughPlayback.subscribe(() => latest.current());
    }
    let raf = 0;
    function loop() {
      latest.current();
      raf = requestAnimationFrame(loop);
    }
    loop();
    return () => cancelAnimationFrame(raf);
  }, [running, visible]);
}

export function useMarks() {
  const { course } = useFly().player;
  return course?.marks ?? [];
}

/** The director's shots of the lap that is on, once the pilots are planned. */
export function useShots() {
  const { course, prepared, count, camera } = useFly().player;
  const lap = useFlythroughPlayback((state) => state.lap);
  return useMemo(() => {
    if (!course || course.race !== prepared || camera !== "director") return [];
    const { race, shots } = course;
    return shots(race.closed ? lap : 0, count).shots.map((shot) => ({
      at: shot.start / race.duration,
      end: shot.end / race.duration,
      name: shot.name as ShotName,
    }));
  }, [course, prepared, count, camera, lap]);
}

export function Time() {
  const total = useFlythroughPlayback((state) => state.durationSeconds ?? 0);
  const element = useRef<HTMLSpanElement>(null);
  useTick(() => {
    if (!element.current) return;
    const { progress } = playhead;
    const { openingSeconds } = useFlythroughPlayback.getState();
    const text =
      progress < 0
        ? `−0:0${Math.min(9, Math.ceil(-progress * openingSeconds))}`
        : formatFlythroughTime(progress * total);
    if (element.current.textContent !== text)
      element.current.textContent = text;
  });
  return <span ref={element} className={s("time")} />;
}
export function TotalTime() {
  const total = useFlythroughPlayback((state) => state.durationSeconds ?? 0);
  return <span className={s("time total")}>{formatFlythroughTime(total)}</span>;
}

// The opening keeps its own short stretch, so the lap never shifts.
const LEAD = 0.055;
const toX = (at: number) => (at < 0 ? (1 + at) * LEAD : LEAD + at * (1 - LEAD));
const toLap = (x: number) =>
  x < LEAD ? x / LEAD - 1 : (x - LEAD) / (1 - LEAD);

export function LapLine() {
  const { course } = useFly().player;
  if (!course) return <div className={s("lapline")} />;
  return <Profile line={course.line} race={course.race} />;
}

/** The Race Line unrolled: its height, its colors, its obstacles and the cuts. */
function Profile({ line, race }: { line: PolylineShape; race: Race }) {
  const t = useTranslations("editor.preview3dOverlay");
  const kinds = useTranslations("shapes.kindLabels");
  const { player, panel } = useFly();
  const { video } = player;
  const host = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 600, h: 46 });
  const [hover, setHover] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const opening = useFlythroughPlayback((state) => state.openingSeconds > 0);
  const { seek, nudge, setScrubbing } = useFlythroughPlayback.getState();
  const marks = useMarks();
  const shots = useShots();
  const id = useId();
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setSize({ w: element.clientWidth, h: element.clientHeight })
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      useFlythroughPlayback.getState().setScrubbing(false);
    };
  }, []);

  const base = h - 11;
  const heights = useMemo(
    () =>
      Array.from(
        { length: 161 },
        (_, i) => race.point((i / 160) * race.length).y
      ),
    [race]
  );
  const peak = Math.max(3, ...heights);
  const yOf = (z: number) => base - 2 - (z / peak) * (base - 7);
  const ridge = heights
    .map((z, i) => `${(toX(i / 160) * w).toFixed(1)},${yOf(z).toFixed(1)}`)
    .join(" L");
  const area = `M${toX(0) * w},${base} L${ridge} L${w},${base} Z`;
  const stops = useMemo(() => {
    const color = raceLinePalette(line);
    const z = line.points.map((point) => point.z ?? 0);
    const low = Math.min(...z);
    const high = Math.max(...z);
    return [1, 0.5, 0].map((at) => ({
      offset: 1 - at,
      color: color(low + at * (high - low)),
    }));
  }, [line]);

  const played = useRef<SVGRectElement>(null);
  const head = useRef<SVGGElement>(null);
  const knob = useRef<SVGCircleElement>(null);
  const spoken = useRef(0);
  const nameOf = (mark: LapMark) =>
    mark.shape.name ||
    (mark.number
      ? t("player.numbered", {
          name: kinds(mark.shape.kind),
          number: mark.number,
        })
      : kinds(mark.shape.kind));
  useTick(() => {
    const at = playhead.progress;
    if (panel.awake && !panel.hidden) {
      const x = toX(at) * w;
      played.current?.setAttribute("width", String(Math.max(0, x)));
      head.current?.setAttribute("transform", `translate(${x.toFixed(2)} 0)`);
      const i = Math.max(0, Math.min(1, at)) * 160;
      const a = heights[Math.floor(i)];
      const b = heights[Math.min(160, Math.floor(i) + 1)];
      knob.current?.setAttribute(
        "cy",
        (at < 0 ? base - 1 : yOf(a + (b - a) * (i % 1))).toFixed(2)
      );
    }
    // Often enough to read out, without flooding a screen reader.
    if (
      (player.playing && performance.now() - spoken.current < 500) ||
      !host.current
    )
      return;
    spoken.current = performance.now();
    const last = marks.filter((mark) => mark.at <= at).at(-1);
    const elapsed = formatFlythroughTime(Math.max(0, at) * race.duration);
    const total = formatFlythroughTime(race.duration);
    const place = t("lapProgressValue", { elapsed, total });
    host.current.setAttribute(
      "aria-valuenow",
      String(Math.round(Math.max(0, at) * 100))
    );
    host.current.setAttribute(
      "aria-valuetext",
      last ? `${place}, ${nameOf(last)}` : place
    );
  });

  const placeOf = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const at = toLap(Math.min(1, Math.max(0, x)));
    return at < 0 && !opening ? 0 : at;
  };
  // Close to an obstacle is close enough.
  const near = (at: number, pixels: number) =>
    marks.find((mark) => Math.abs(mark.at - at) * w < pixels);
  const describe = (at: number) => {
    if (at < 0) return t("player.shot.opening");
    const mark = near(at, 9);
    if (mark) return nameOf(mark);
    const shot = shots.find((item) => at < item.end);
    return shot ? t(`player.shot.${shot.name}`) : "";
  };
  const release = () => {
    setHeld(false);
    setScrubbing(false);
  };
  return (
    <div
      ref={host}
      data-lapline
      className={s("lapline", held && "held")}
      role="slider"
      tabIndex={0}
      aria-label={t("lapProgress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      aria-disabled={!!video}
      onPointerDown={(event) => {
        if (event.button || video) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setHeld(true);
        setScrubbing(true);
        const at = placeOf(event);
        seek(near(at, 5)?.at ?? at);
      }}
      onPointerMove={(event) => {
        const at = placeOf(event);
        if (held) seek(at);
        if (event.pointerType === "mouse" || held) setHover(at);
      }}
      onPointerUp={(event) => {
        release();
        if (event.pointerType !== "mouse") setHover(null);
      }}
      onPointerCancel={() => {
        release();
        setHover(null);
      }}
      onPointerLeave={() => {
        if (!held) setHover(null);
      }}
      onKeyDown={(event) => {
        if (video) return;
        if (event.key === "Home") seek(0);
        else if (event.key === "End") {
          player.setPlaying(false);
          seek(race.closed ? 0.9999 : 1);
        } else if (event.key === "PageUp") nudge(5);
        else if (event.key === "PageDown") nudge(-5);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <svg width={w} height={h} aria-hidden="true">
        <defs>
          <linearGradient
            id={id + "height"}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={yOf(Math.max(...heights))}
            y2={yOf(Math.min(...heights)) + 0.01}
          >
            {stops.map((stop) => (
              <stop
                key={stop.offset}
                offset={stop.offset}
                stopColor={stop.color}
              />
            ))}
          </linearGradient>
          <clipPath id={id + "played"}>
            <rect ref={played} x="0" y="0" height={h} />
          </clipPath>
        </defs>
        <path d={area} className={s("ground")} />
        <path d={`M${ridge}`} className={s("ridge")} />
        <line
          x1={1}
          x2={toX(0) * w - 3}
          y1={base}
          y2={base}
          className={s("rail lead", !opening && "leadOff")}
        />
        <line
          x1={toX(0) * w}
          x2={w}
          y1={base}
          y2={base}
          className={s("rail")}
        />
        <g clipPath={`url(#${id}played)`}>
          <path d={area} fill={`url(#${id}height)`} opacity="0.42" />
          <path
            d={`M${ridge}`}
            fill="none"
            stroke={`url(#${id}height)`}
            strokeWidth="1.75"
          />
          <line
            x1={1}
            x2={toX(0) * w - 3}
            y1={base}
            y2={base}
            className={s("rail done")}
          />
          <line
            x1={toX(0) * w}
            x2={w}
            y1={base}
            y2={base}
            className={s("rail done")}
          />
        </g>
        <g className={s("cuts")}>
          {shots.slice(1).map((shot) => (
            <rect
              key={shot.at}
              x={toX(shot.at) * w - 1}
              y={base - 2}
              width="2"
              height="4"
            />
          ))}
        </g>
        {marks.map((mark) => (
          <line
            key={mark.shape.id + mark.at}
            x1={toX(mark.at) * w}
            x2={toX(mark.at) * w}
            y1={base + 5}
            y2={base + (mark.shape.kind === "flag" ? 7 : 10)}
            className={s("mark")}
          />
        ))}
        {hover !== null && (
          <line
            x1={toX(hover) * w}
            x2={toX(hover) * w}
            y1={2}
            y2={base}
            className={s("ghost")}
          />
        )}
        <g ref={head}>
          <line y1={1} y2={base + 3} className={s("needle")} />
          <circle ref={knob} r="4.5" className={s("knob")} />
        </g>
      </svg>
      {hover !== null && !video && (
        <Peek
          at={hover}
          x={toX(hover) * w}
          width={w}
          time={
            hover < 0
              ? t("player.beforeStart")
              : formatFlythroughTime(hover * race.duration)
          }
          label={describe(hover)}
        />
      )}
    </div>
  );
}

/** A small picture of the moment under the pointer, from the current camera. */
function Peek({
  at,
  x,
  width,
  time,
  label,
}: {
  at: number;
  x: number;
  width: number;
  time: string;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  const { camera, playing } = useFly().player;
  const latest = useRef(at);
  useEffect(() => {
    latest.current = at;
  }, [at]);
  const pausedAt = playing ? undefined : at;
  const { tray } = useFly().panel;

  // The tray stands where the picture would go.
  const picture = tray === null;
  useEffect(() => {
    if (!picture || !canvas.current) return;
    return showPreview({
      canvas: canvas.current,
      camera,
      at: () => pausedAt ?? latest.current,
      every: 60,
    });
  }, [camera, picture, pausedAt]);
  const half = 84;
  return (
    <div
      className={s("peek")}
      style={{ left: Math.min(width - half, Math.max(half, x)) }}
    >
      {picture && <canvas ref={canvas} width={320} height={180} />}
      <p>
        <b>{time}</b> {label}
      </p>
    </div>
  );
}

/** What stays while the controls rest: where you are in the lap. */
export function Hairline() {
  const { panel } = useFly();
  const bar = useRef<HTMLElement>(null);
  useTick(() => {
    if (bar.current)
      bar.current.style.scale = `${Math.max(0, playhead.progress)} 1`;
  }, !panel.awake && !panel.hidden);
  return (
    <div className={s("hairline")} aria-hidden="true">
      <i ref={bar} />
    </div>
  );
}
