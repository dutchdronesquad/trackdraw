import { SafetyNetsToggle } from "./overlay-controls";
import { canvasControlButton, canvasControlGroup } from "../control-styles";
import { CanvasControlButton } from "../CanvasControlButton";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  Clapperboard,
  Focus,
  Grid2x2,
  Play,
  Pause,
  Scan,
  Wind,
  SlidersHorizontal,
  X,
} from "lucide-react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { TooltipProvider } from "@/components/AppTooltip";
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

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Camera actions sit as one group in the top-right corner.
 * Home fits the course, top view looks straight down like the
 * 2D plan, and "." focuses the selected item.
 */
export function CameraFramingOverlay({
  active,
  disabled,
  focusItemId,
  onFrame,
}: {
  active: boolean;
  disabled: boolean;
  focusItemId?: string;
  onFrame: FrameTrack;
}) {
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
        className={cn(
          canvasControlGroup,
          "top-3 right-3 z-20 flex-col gap-0.5"
        )}
      >
        <CanvasControlButton
          disabled={disabled}
          icon={<Scan className="size-4" aria-hidden="true" />}
          label={t("fitCourse")}
          shortcut={t("fitCourseShortcut")}
          onClick={() => onFrame()}
        />
        <CanvasControlButton
          disabled={disabled}
          icon={<Grid2x2 className="size-4" aria-hidden="true" />}
          label={t("topView")}
          onClick={() => onFrame(undefined, "top")}
        />
        {focusItemId ? (
          <CanvasControlButton
            disabled={disabled}
            icon={<Focus className="size-4" aria-hidden="true" />}
            label={t("focusItem")}
            shortcut="."
            onClick={() => onFrame(focusItemId)}
          />
        ) : null}
      </div>
    </TooltipProvider>
  );
}

const flyBar = cn(
  canvasControlGroup,
  "motion-safe:animate-in motion-safe:fade-in bottom-3 left-1/2 z-30 -translate-x-1/2 items-center motion-safe:duration-300"
);

const flyBarButton = cn(
  canvasControlButton,
  "h-9 w-auto shrink-0 gap-2 rounded-lg text-[13px] font-medium whitespace-nowrap"
);

export function FlyThroughProgress({ compact }: { compact: boolean }) {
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
      <span className="text-foreground px-2 font-mono text-xs whitespace-nowrap tabular-nums">
        {elapsed}
        <span className="text-muted-foreground @max-[330px]/preview:hidden">
          {" "}
          / {total}
        </span>
      </span>
    );
  return (
    <div className="text-muted-foreground flex min-w-0 items-center gap-2.5 px-2 font-mono text-xs tabular-nums">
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
        <SliderPrimitive.Track className="bg-foreground/15 relative h-1 w-full grow overflow-hidden rounded-full">
          <SliderPrimitive.Range className="bg-foreground absolute h-full" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={t("lapProgress")}
          aria-valuetext={t("lapProgressValue", { elapsed, total })}
          className="bg-foreground focus-visible:ring-ring block size-3 rounded-full shadow-sm focus-visible:ring-2 focus-visible:outline-none"
        />
      </SliderPrimitive.Root>
      <span className="w-[7ch] shrink-0">{total}</span>
    </div>
  );
}

function FlyBarDivider() {
  return <span aria-hidden="true" className="bg-border mx-1 h-5 w-px" />;
}

export function FlyThroughControlsOverlay({
  compactPane = false,
  flyMode,
  playing,
  onExit,
  setPlaying,
  onCinematic,
}: {
  onCinematic?: () => void;
  compactPane?: boolean;
  flyMode: boolean;
  playing: boolean;
  onExit: () => void;
  setPlaying: (value: boolean | ((previous: boolean) => boolean)) => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const settings = useFpvSettings((state) => state.settings);
  const { unitSystem } = useMeasurementUnitSystem();
  const compact = useIsMobile() || compactPane;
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
      onExit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flyMode, settingsOpen, onExit]);

  if (!flyMode) return null;

  const speed = formatFpvSpeed(settings.speedMps, unitSystem, t);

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
        className={cn(flyBarButton, "w-9")}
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
      className={cn(flyBar, "max-w-[calc(100%-1rem)] gap-0.5 p-1.5")}
    >
      <button
        type="button"
        aria-label={playing ? t("pause") : t("play")}
        className={cn(
          canvasControlButton,
          "bg-foreground text-background hover:bg-foreground/90 hover:text-background mr-1 size-9 shrink-0 rounded-lg"
        )}
        onClick={() => setPlaying((value) => !value)}
      >
        {playing ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="size-4 fill-current" />
        )}
      </button>
      <FlyThroughProgress compact={compact} />
      {onCinematic && (
        <button
          type="button"
          className={cn(flyBarButton, "w-9")}
          onClick={onCinematic}
          aria-label={t("race.cinematic")}
          title={t("race.cinematic")}
        >
          <Clapperboard className="size-4" />
        </button>
      )}
      <SafetyNetsToggle showLabel={!compact} />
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
          onClick={onExit}
        >
          <X className="size-4" />
        </button>
      ) : (
        <button
          type="button"
          className={cn(flyBarButton, "pr-1.5 pl-3")}
          onClick={onExit}
        >
          {t("exit")}
          <Kbd className="font-mono text-[10.5px]">{t("exitShortcut")}</Kbd>
        </button>
      )}
    </div>
  );
}

export function StartFlyThroughButton({
  onClick,
  onCinematic,
}: {
  onClick: () => void;
  onCinematic?: () => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  if (onCinematic)
    return (
      <div
        role="group"
        aria-label={t("flyThrough")}
        className={cn(
          flyBar,
          "max-w-[calc(100%-1rem)] gap-1 rounded-full px-1"
        )}
      >
        <span className="text-muted-foreground pr-1 pl-2.5 text-xs font-medium @max-[520px]/preview:hidden">
          {t("flyThrough")}
        </span>
        <button
          type="button"
          className={cn(flyBarButton, "rounded-full px-3")}
          onClick={onClick}
        >
          <Wind className="size-4" />
          {t("race.fpv")}
        </button>
        <FlyBarDivider />
        <button
          type="button"
          className={cn(
            flyBarButton,
            "bg-foreground text-background hover:bg-foreground/90 hover:text-background rounded-full px-3"
          )}
          onClick={onCinematic}
        >
          <Clapperboard className="size-4" />
          {t("race.cinematic")}
        </button>
      </div>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        flyBar,
        "hover:bg-muted focus-visible:ring-ring cursor-pointer gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-medium focus-visible:ring-2 motion-safe:transition-colors"
      )}
    >
      <span className="bg-foreground/10 text-foreground flex size-5 items-center justify-center rounded-full">
        <Wind className="size-3" aria-hidden />
      </span>
      {t("flyThrough")}
    </button>
  );
}
