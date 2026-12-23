import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import {
  Clapperboard,
  Drone,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Video,
  X,
  Grid2x2,
  Zap,
  Camera,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Shape } from "@/lib/types";
import { createRace } from "@/lib/track/race-simulation";
import type { RaceView } from "./race-camera";
import type { Simulation } from "./RaceSimulation";
import { FlyThroughProgress } from "./overlays";
import { canvasControlGroup } from "../control-styles";
import { cn } from "@/lib/utils";

const initial = {
  rate: 1,
  playing: false,
  view: "follow" as RaceView,
  count: 3,
  trails: true,
  restart: 0,
  exporting: false,
  blocked: false,
  finished: false,
  progress: 0,
  lineId: "",
};

export function useRaceControls(
  shapes: Shape[],
  speed: number,
  available: boolean
) {
  const [open, setOpen] = useState(false);
  const [state, set] = useState(initial);
  const close = useCallback(() => {
    setOpen(false);
    set(initial);
  }, []);
  if (open && !available) close();
  const lines = useMemo(
    () =>
      open
        ? shapes.flatMap((shape) => {
            if (shape.kind !== "polyline") return [];
            const race = createRace(shape, speed, shapes);
            return race ? [{ id: shape.id, name: shape.name, race }] : [];
          })
        : [],
    [open, shapes, speed]
  );
  const line = lines.find((item) => item.id === state.lineId) ?? lines[0];
  const simulation: Simulation | null = line
    ? { ...state, race: line.race }
    : null;
  const blocked = useCallback(
    (value: boolean) =>
      set((s) =>
        s.blocked === value
          ? s
          : { ...s, blocked: value, exporting: false, playing: false }
      ),
    []
  );
  const finish = useCallback(
    () => set((s) => ({ ...s, playing: false, finished: true })),
    []
  );
  const progress = useCallback(
    (value: number | null) =>
      set((s) => ({
        ...s,
        exporting: value !== null && value >= 0,
        progress: value ?? 0,
      })),
    []
  );
  useEffect(() => {
    if (!open) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) close();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open, close]);
  return {
    open,
    setOpen,
    startCinematic: () => {
      set({ ...initial, playing: true, view: "director" });
      setOpen(true);
    },
    simulation,
    finish,
    blocked,
    progress,
    close,
    state,
    set,
    lines,
    line,
  };
}

export function RaceControls({
  controls,
  onTop,
  disabled,
}: {
  controls: ReturnType<typeof useRaceControls>;
  onTop: () => void;
  disabled: boolean;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const { open, setOpen, close, state, set, lines, line } = controls;
  const { playing, exporting, count, view, trails, progress } = state;
  const restart = () =>
    set({
      ...state,
      restart: state.restart + 1,
      finished: false,
      playing: true,
    });
  if (!open)
    return (
      <Button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        variant="outline"
        size="sm"
        title={t("race.title")}
        aria-label={t("race.title")}
        className="bg-card absolute bottom-3 left-3 z-20 rounded-full px-2.5 shadow-sm"
      >
        <Drone />
        <span className="@max-[520px]/preview:hidden">{t("race.title")}</span>
      </Button>
    );
  return (
    <div
      role="group"
      aria-label={t("race.title")}
      className={cn(
        canvasControlGroup,
        "bottom-3 left-1/2 z-30 max-h-[calc(100%-1rem)] w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-col gap-1 overflow-auto p-2"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 pl-1 text-xs font-semibold">
          <Drone className="size-4" />
          {t("race.title")}
        </span>
        {lines.length > 1 && (
          <Select
            disabled={exporting}
            value={line?.id}
            onValueChange={(lineId) =>
              set({
                ...state,
                lineId,
                finished: false,
                playing: false,
                restart: state.restart + 1,
              })
            }
          >
            <SelectTrigger
              aria-label={t("groundMarkers.raceLine")}
              className="h-8 w-32 min-w-0 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {lines.map((l, i) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.name || t("groundMarkers.route", { number: i + 1 })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          type="button"
          size="icon"
          className="size-8"
          variant="ghost"
          aria-label={t("race.stop")}
          title={t("race.stop")}
          onClick={close}
        >
          <X />
        </Button>
      </div>
      {!line ? (
        <p className="text-muted-foreground max-w-64 px-1 pb-1 text-xs">
          {t("race.empty")}
        </p>
      ) : state.blocked ? (
        <p role="alert" className="text-destructive max-w-64 px-1 pb-1 text-xs">
          {t("race.blocked")}
        </p>
      ) : exporting ? (
        <p role="status" className="px-1 text-xs tabular-nums">
          {t("race.progress", { percent: Math.round(progress * 100) })}
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-1">
            <FlyThroughProgress compact={false} />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 w-11 shrink-0 text-xs tabular-nums"
              title={t("race.rate")}
              aria-label={t("race.rate")}
              onClick={() =>
                set({
                  ...state,
                  rate: state.rate === 1 ? 2 : state.rate === 2 ? 0.5 : 1,
                })
              }
            >
              {state.rate}×
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-0.5">
            <Action
              primary
              label={playing ? t("pause") : t("play")}
              icon={playing ? Pause : Play}
              onClick={
                state.finished
                  ? restart
                  : () => set({ ...state, playing: !playing })
              }
            />
            <Action
              label={t("race.restart")}
              icon={RotateCcw}
              onClick={restart}
            />
            <Action
              label={count === 3 ? t("race.solo") : t("race.pack")}
              icon={count === 3 ? UsersRound : Drone}
              onClick={() => set({ ...state, count: count === 3 ? 1 : 3 })}
            />
            <Action
              label={t("race.trails")}
              icon={Zap}
              pressed={trails}
              onClick={() => set({ ...state, trails: !trails })}
            />
            <Action
              label={t("race.director")}
              icon={Clapperboard}
              pressed={view === "director"}
              onClick={() =>
                set({
                  ...state,
                  view: view === "director" ? "follow" : "director",
                })
              }
            />
            <Action
              label={
                view !== "orbit"
                  ? t("race.orbit")
                  : count === 3
                    ? t("race.followPack")
                    : t("race.follow")
              }
              icon={view !== "orbit" ? Orbit : Camera}
              onClick={() =>
                set({ ...state, view: view === "orbit" ? "follow" : "orbit" })
              }
            />
            <Action
              label={t("topView")}
              icon={Grid2x2}
              onClick={() => {
                set({ ...state, view: "orbit" });
                onTop();
              }}
            />
            <Action
              label={t("race.export")}
              icon={Video}
              onClick={() =>
                set({ ...state, playing: false, progress: 0, exporting: true })
              }
            />
          </div>
          {progress < 0 && (
            <p role="alert" className="text-destructive max-w-64 px-1 text-xs">
              {t("race.failed")}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Action({
  label,
  icon: Icon,
  primary,
  pressed,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  primary?: boolean;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant={primary ? "default" : pressed ? "secondary" : "ghost"}
      size="icon"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <Icon />
    </Button>
  );
}
