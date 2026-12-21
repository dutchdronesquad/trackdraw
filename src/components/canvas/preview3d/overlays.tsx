import { previewControlGroup } from "./control-styles";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import {
  Focus,
  Info,
  Grid2x2,
  Move3D,
  MoveVertical,
  Play,
  Pause,
  Route,
  RotateCcw,
  Scan,
  Wind,
  SlidersHorizontal,
  X,
} from "lucide-react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import {
  Popover,
  PopoverAnchor,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/AppTooltip";
import { Kbd } from "@/components/ui/kbd";
import { useIsMobile } from "@/hooks/use-mobile";
import type { FrameTrack } from "./OrbitCamera";
import { cn } from "@/lib/utils";
import {
  formatFlythroughTime,
  useFlythroughPlayback,
} from "@/store/flythrough-playback";
import { FpvSettingsControls, formatFpvSpeed } from "./fpv-settings-controls";
import { useFpvSettings } from "@/store/fpv-settings";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { useTranslations } from "use-intl";

function CanvasHintPill({
  icon,
  compact = false,
  position = "top-3 md:@max-[1340px]/preview:top-17 md:w-max md:max-w-[calc(100%-8rem)]",
  onClick,
  children,
}: {
  icon?: ReactNode;
  compact?: boolean;
  position?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") onClick();
            }
          : undefined
      }
      className={`absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-sky-200/16 bg-slate-950/72 px-3.5 py-1.5 text-[11px] font-medium text-sky-50/88 shadow-[0_12px_32px_rgba(15,23,42,0.28)] backdrop-blur-md select-none ${
        onClick
          ? "cursor-pointer transition-colors hover:bg-slate-900/80 hover:text-sky-50"
          : "pointer-events-none"
      } ${position} ${compact ? "@max-[800px]/preview:hidden" : ""}`}
    >
      {icon ? (
        <span className="flex size-5 items-center justify-center rounded-full bg-sky-300/12 text-sky-200/85">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0">{children}</span>
    </div>
  );
}

export function FieldWatermark({
  fw,
  fh,
  isDark,
}: {
  fw: number;
  fh: number;
  isDark: boolean;
}) {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);
  const [aspect, setAspect] = useState(799 / 200);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      const scale = 3;
      const sourceW = img.naturalWidth || 799;
      const sourceH = img.naturalHeight || 200;
      const w = sourceW * scale;
      const h = sourceH * scale;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = isDark ? 0.12 : 0.06;
      ctx.drawImage(img, 0, 0, w, h);
      const tex = new THREE.CanvasTexture(canvas);
      setTexture((previous) => {
        previous?.dispose();
        return tex;
      });
      setAspect(sourceW / sourceH);
    };
    img.src = `/assets/brand/trackdraw-logo-mono-${isDark ? "darkbg" : "lightbg"}.svg`;

    return () => {
      active = false;
    };
  }, [isDark]);

  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture) return null;
  const planeW = Math.min(fw * 0.55, fh * 0.55 * aspect);
  const planeH = planeW / aspect;

  return (
    <mesh position={[fw / 2, 0.015, fh / 2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[planeW, planeH]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

const cameraButton =
  "inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-sky-50/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-sky-200/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40";

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

function CameraFramingButton({
  disabled,
  icon,
  label,
  shortcut,
  onClick,
}: {
  disabled: boolean;
  icon: ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cameraButton}
          aria-label={label}
          aria-keyshortcuts={
            shortcut === "." ? "Period" : (shortcut ?? undefined)
          }
          disabled={disabled}
          onClick={onClick}
        >
          {icon}
        </button>
      </TooltipTrigger>
      <TooltipContent side="left" className="flex items-center gap-2">
        {label}
        {shortcut ? (
          <Kbd className="bg-white/12 font-mono text-[10.5px] text-neutral-50/75">
            {shortcut}
          </Kbd>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}

type CameraFramingProps = {
  active: boolean;
  disabled: boolean;
  focusItemId?: string;
  onFrame: FrameTrack;
};

/**
 * Camera actions sit as one group in the top-right corner, in the same glass
 * as the 3D hints. Home fits the course, top view looks straight down like the
 * 2D plan, and "." focuses the selected item.
 */
export function CameraFramingOverlay({
  active,
  disabled,
  focusItemId,
  onFrame,
  hint,
}: CameraFramingProps & { hint?: string }) {
  const t = useTranslations("editor.preview3dOverlay");

  useEffect(() => {
    if (!active || disabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTypingTarget(event.target)
      )
        return;
      if (event.key === "Home") {
        event.preventDefault();
        onFrame();
      } else if (event.key === "." && focusItemId) {
        event.preventDefault();
        onFrame(focusItemId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, disabled, focusItemId, onFrame]);

  return (
    <TooltipProvider delayDuration={300}>
      <div
        role="group"
        aria-label={t("camera")}
        className={cn(previewControlGroup, "right-3 z-20 flex-col gap-0.5")}
      >
        <CameraFramingButton
          disabled={disabled}
          icon={<Scan className="size-4" aria-hidden="true" />}
          label={t("fitCourse")}
          shortcut={t("fitCourseShortcut")}
          onClick={() => onFrame()}
        />
        <CameraFramingButton
          disabled={disabled}
          icon={<Grid2x2 className="size-4" aria-hidden="true" />}
          label={t("topView")}
          onClick={() => onFrame(undefined, "top")}
        />
        {focusItemId ? (
          <CameraFramingButton
            disabled={disabled}
            icon={<Focus className="size-4" aria-hidden="true" />}
            label={t("focusItem")}
            shortcut="."
            onClick={() => onFrame(focusItemId)}
          />
        ) : null}
        {hint && active && (
          <Popover key={hint}>
            <PopoverTrigger
              aria-label={t("showHint")}
              disabled={disabled}
              className={cn(
                cameraButton,
                "data-[state=open]:bg-white/15 @min-[800px]/preview:hidden"
              )}
            >
              <Info className="size-4" aria-hidden />
            </PopoverTrigger>
            <PopoverContent
              side="left"
              align="end"
              sideOffset={8}
              aria-label={t("showHint")}
              className="w-fit max-w-64 rounded-xl border-sky-200/16 bg-slate-950/85 px-3 py-2 text-xs text-sky-50 shadow-lg backdrop-blur-md"
            >
              {hint}
            </PopoverContent>
          </Popover>
        )}
      </div>
    </TooltipProvider>
  );
}

const flyBarButton =
  "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-[13px] font-medium whitespace-nowrap text-sky-50/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-sky-200/60 focus-visible:outline-none";

function FlyThroughProgress({ compact }: { compact: boolean }) {
  const t = useTranslations("editor.preview3dOverlay");
  const progress = useFlythroughPlayback((state) => state.progress);
  const durationSeconds = useFlythroughPlayback(
    (state) => state.durationSeconds
  );
  const seek = useFlythroughPlayback((state) => state.seek);
  if (durationSeconds === null) return null;
  const elapsed = formatFlythroughTime(progress * durationSeconds);
  const total = formatFlythroughTime(durationSeconds);
  if (compact)
    return (
      <span className="px-2 font-mono text-xs whitespace-nowrap text-sky-50/80 tabular-nums">
        {elapsed}
        <span className="text-sky-50/45"> / {total}</span>
      </span>
    );
  return (
    <div className="flex min-w-0 items-center gap-2.5 px-2 font-mono text-xs text-sky-50/75 tabular-nums">
      <span className="w-[7ch] shrink-0 text-right">{elapsed}</span>
      <SliderPrimitive.Root
        value={[progress]}
        min={0}
        max={1}
        step={0.001}
        onValueChange={([next]) => {
          if (typeof next === "number") seek(next);
        }}
        className="relative flex h-4 w-48 min-w-12 touch-none items-center select-none"
      >
        <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-white/18">
          <SliderPrimitive.Range className="absolute h-full bg-white" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={t("lapProgress")}
          aria-valuetext={t("lapProgressValue", { elapsed, total })}
          className="block size-3 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.4)] focus-visible:ring-2 focus-visible:ring-sky-200/60 focus-visible:outline-none"
        />
      </SliderPrimitive.Root>
      <span className="w-[7ch] shrink-0">{total}</span>
    </div>
  );
}

function FlyBarDivider() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/14" />;
}

export function FlyThroughControlsOverlay({
  flyMode,
  playing,
  setFlyMode,
  setPlaying,
}: {
  flyMode: boolean;
  playing: boolean;
  setFlyMode: (value: boolean) => void;
  setPlaying: (value: boolean | ((previous: boolean) => boolean)) => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const settings = useFpvSettings((state) => state.settings);
  const { unitSystem } = useMeasurementUnitSystem();
  const compact = useIsMobile();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsAnchorRef = useRef<HTMLSpanElement>(null);

  // Leaving the fly-through closes the panel, so it never reopens on entry.
  const [wasFlyMode, setWasFlyMode] = useState(flyMode);
  if (wasFlyMode !== flyMode) {
    setWasFlyMode(flyMode);
    if (!flyMode) setSettingsOpen(false);
  }

  // Esc leaves the fly-through, unless it is closing the settings first.
  useEffect(() => {
    if (!flyMode || settingsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setFlyMode(false);
      setPlaying(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flyMode, settingsOpen, setFlyMode, setPlaying]);

  if (!flyMode) return null;

  const speed = formatFpvSpeed(settings.speedMps, unitSystem, t);
  const exit = () => {
    setFlyMode(false);
    setPlaying(false);
  };
  const settingsButtons = (
    <>
      <button
        type="button"
        className={cn(
          flyBarButton,
          "px-2.5 font-mono text-xs tabular-nums",
          !compact && "w-24"
        )}
        aria-label={t("cameraSettingsWithSpeed", { speed })}
        onClick={() => setSettingsOpen(true)}
      >
        {speed}
      </button>
      <button
        type="button"
        className={cn(
          flyBarButton,
          "w-9",
          settingsOpen && "bg-white/16 text-white"
        )}
        aria-label={t("cameraSettings")}
        aria-expanded={settingsOpen}
        onClick={() => setSettingsOpen((open) => !open)}
      >
        <SlidersHorizontal className="size-4" />
      </button>
    </>
  );

  return (
    <div
      role="toolbar"
      aria-label={t("flyThrough")}
      className="absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-0.5 rounded-xl border border-sky-200/16 bg-slate-950/78 p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.28)] backdrop-blur-md select-none"
    >
      <button
        type="button"
        aria-label={playing ? t("pause") : t("play")}
        className="mr-1 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white text-slate-950 transition-colors hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-sky-200/60 focus-visible:outline-none"
        onClick={() => setPlaying((value) => !value)}
      >
        {playing ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="size-4 fill-current" />
        )}
      </button>
      <FlyThroughProgress compact={compact} />
      <FlyBarDivider />
      {compact ? (
        <>
          {settingsButtons}
          <Drawer open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DrawerContent>
              <DrawerTitle className="sr-only">
                {t("cameraSettings")}
              </DrawerTitle>
              <div className="px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <FpvSettingsControls size="touch" />
              </div>
            </DrawerContent>
          </Drawer>
        </>
      ) : (
        <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
          <PopoverAnchor asChild>
            <span ref={settingsAnchorRef} className="flex items-center">
              {settingsButtons}
            </span>
          </PopoverAnchor>
          <PopoverContent
            side="top"
            align="end"
            sideOffset={10}
            className="max-h-[70dvh] w-76 max-w-[calc(100vw-2rem)] overflow-y-auto px-4 pt-3 pb-2.5"
            onInteractOutside={(event) => {
              // The bar's own buttons toggle the panel themselves.
              if (
                event.target instanceof Node &&
                settingsAnchorRef.current?.contains(event.target)
              )
                event.preventDefault();
            }}
          >
            <FpvSettingsControls />
          </PopoverContent>
        </Popover>
      )}
      <FlyBarDivider />
      {compact ? (
        <button
          type="button"
          className={cn(flyBarButton, "w-9")}
          aria-label={t("exitFlyThrough")}
          onClick={exit}
        >
          <X className="size-4" />
        </button>
      ) : (
        <button
          type="button"
          className={cn(flyBarButton, "pr-1.5 pl-3")}
          onClick={exit}
        >
          {t("exit")}
          <Kbd className="bg-white/12 font-mono text-[10.5px] text-sky-50/75">
            {t("exitShortcut")}
          </Kbd>
        </button>
      )}
    </div>
  );
}

export function TrackPreview3DHintOverlays({
  camera,
  compactHints = false,
  flyMode,
  hasPath,
  hasSelectedDiveGate,
  hasSelectedRotatable,
  isMobile,
  readOnly,
  selectedPolyline,
  onStartFlyThrough,
}: {
  camera?: CameraFramingProps;
  compactHints?: boolean;
  flyMode: boolean;
  hasPath: boolean;
  hasSelectedDiveGate: boolean;
  hasSelectedRotatable: boolean;
  isMobile: boolean;
  readOnly: boolean;
  selectedPolyline: unknown;
  onStartFlyThrough: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const hint = selectedPolyline
    ? {
        Icon: MoveVertical,
        text: isMobile ? t("dragWaypointMobile") : t("dragWaypointDesktop"),
      }
    : hasSelectedDiveGate && !readOnly
      ? {
          Icon: RotateCcw,
          text: isMobile ? t("dragDiveGateMobile") : t("dragDiveGateDesktop"),
        }
      : hasSelectedRotatable && !readOnly
        ? { Icon: RotateCcw, text: t("dragRing") }
        : !isMobile && !hasSelectedRotatable
          ? { Icon: Move3D, text: t("orbitHint") }
          : null;
  const compact = compactHints && !!camera;
  return (
    <>
      {!flyMode && camera && (
        <CameraFramingOverlay
          {...camera}
          hint={compact ? hint?.text : undefined}
        />
      )}
      {!flyMode && hint && (
        <CanvasHintPill
          compact={compact}
          icon={<hint.Icon className="size-3" />}
        >
          <span className="text-center text-balance">{hint.text}</span>
        </CanvasHintPill>
      )}
      {hasPath && !flyMode && !isMobile ? (
        <CanvasHintPill
          icon={<Wind className="size-3" />}
          position="bottom-3 z-30"
          onClick={onStartFlyThrough}
        >
          {t("flyThrough")}
        </CanvasHintPill>
      ) : null}

      {!hasPath && !readOnly && !isMobile ? (
        <CanvasHintPill icon={<Route className="size-3" />} position="bottom-4">
          {t("drawRoute")}
        </CanvasHintPill>
      ) : null}
    </>
  );
}
