import { useId, useMemo } from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  createVideoPath,
  videoTiming,
} from "@/lib/export/flythrough/video-path";
import { FPV_LIMITS, type FpvSettings } from "@/lib/track/fpv-settings";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import { cn } from "@/lib/utils";
import type { PolylineShape } from "@/lib/types";
import { formatFlythroughTime } from "@/store/flythrough-playback";
import { useFpvSettings } from "@/store/fpv-settings";

type SliderKey = "speedMps" | "fov" | "uptilt";
const SLIDER_KEYS: SliderKey[] = ["speedMps", "fov", "uptilt"];

export function formatFpvSpeed(
  speedMps: number,
  unitSystem: MeasurementUnitSystem,
  t: ReturnType<typeof useTranslations>
) {
  return t("speedValue", {
    speed: formatMeasurement(speedMps, unitSystem, { precision: 1 }),
  });
}

/** One line for places that show the camera without editing it. */
export function useFpvSettingsSummary(settings: FpvSettings) {
  const t = useTranslations("editor.preview3dOverlay");
  const { unitSystem } = useMeasurementUnitSystem();
  return t("cameraSummary", {
    speed: formatFpvSpeed(settings.speedMps, unitSystem, t),
    fov: settings.fov,
    uptilt: settings.uptilt,
    banking: settings.bankingEnabled ? t("bankingOn") : t("bankingOff"),
  });
}

function FpvSlider({
  label,
  valueText,
  value,
  min,
  max,
  step,
  size,
  onChange,
}: {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  size: "default" | "touch";
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className={size === "touch" ? "py-3" : "py-2.5"}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <span
          id={id}
          className={cn(
            "text-foreground font-medium",
            size === "touch" ? "text-sm" : "text-[13px]"
          )}
        >
          {label}
        </span>
        <output
          htmlFor={id}
          className="text-muted-foreground font-mono text-xs tabular-nums"
        >
          {valueText}
        </output>
      </div>
      <SliderPrimitive.Root
        data-vaul-no-drag=""
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([next]) => {
          if (typeof next === "number") onChange(next);
        }}
        className={cn(
          "relative flex w-full touch-none items-center select-none",
          size === "touch" ? "h-6" : "h-4"
        )}
      >
        <SliderPrimitive.Track className="bg-primary/15 relative h-1 w-full grow overflow-hidden rounded-full">
          <SliderPrimitive.Range className="bg-primary absolute h-full" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-labelledby={id}
          aria-valuetext={valueText}
          className={cn(
            "border-primary bg-background focus-visible:ring-ring/50 block rounded-full border-2 shadow-sm transition-shadow focus-visible:ring-4 focus-visible:outline-none",
            size === "touch" ? "size-6" : "size-4"
          )}
        />
      </SliderPrimitive.Root>
    </div>
  );
}

/**
 * Shared controls: the same browser preferences drive preview and WebM export.
 * The fly-through panel shows a hint that the export reuses them; the export
 * dialog itself does not need it.
 */
export function FpvSettingsControls({
  showExportHint = true,
  size = "default",
}: {
  showExportHint?: boolean;
  size?: "default" | "touch";
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const { unitSystem } = useMeasurementUnitSystem();
  const { settings, update, reset } = useFpvSettings();
  const touch = size === "touch";
  const valueText = (key: SliderKey) =>
    key === "speedMps"
      ? formatFpvSpeed(settings.speedMps, unitSystem, t)
      : `${settings[key]}°`;

  return (
    <div>
      <div
        className={cn(
          "flex items-center justify-between gap-3",
          touch ? "pb-1" : "pb-0.5"
        )}
      >
        <p
          className={cn(
            "text-foreground font-semibold",
            touch ? "text-base" : "text-[13px]"
          )}
        >
          {t("cameraSettings")}
        </p>
        <button
          type="button"
          onClick={reset}
          className={cn(
            "text-muted-foreground hover:text-foreground hover:bg-muted/60 -mr-2 rounded-md px-2 font-medium transition-colors",
            touch ? "min-h-11 text-sm" : "h-7 text-xs"
          )}
        >
          {t("resetCamera")}
        </button>
      </div>
      {SLIDER_KEYS.map((key) => (
        <FpvSlider
          key={key}
          label={t(key)}
          valueText={valueText(key)}
          value={settings[key]}
          min={FPV_LIMITS[key].min}
          max={FPV_LIMITS[key].max}
          step={FPV_LIMITS[key].step}
          size={size}
          onChange={(next) => update({ [key]: next })}
        />
      ))}
      <label
        className={cn(
          "flex cursor-pointer items-center justify-between gap-3",
          touch ? "min-h-12 py-2" : "py-2.5"
        )}
      >
        <span
          className={cn(
            "text-foreground font-medium",
            touch ? "text-sm" : "text-[13px]"
          )}
        >
          {t("banking")}
        </span>
        <Switch
          checked={settings.bankingEnabled}
          aria-label={t("banking")}
          onCheckedChange={(bankingEnabled) => update({ bankingEnabled })}
        />
      </label>
      {showExportHint ? (
        <p
          className={cn(
            "text-muted-foreground border-border/60 border-t",
            touch
              ? "-mx-4 mt-1 px-4 pt-3 text-[13px]"
              : "-mx-4 mt-1 px-4 pt-2.5 text-xs"
          )}
        >
          {t("cameraSettingsHint")}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Export view of the same preferences: one summary line instead of the full
 * controls, so the export action stays in view. Edit opens the shared panel.
 */
export function FpvExportCameraSettings() {
  const t = useTranslations("editor.preview3dOverlay");
  const settings = useFpvSettings((state) => state.settings);
  const summary = useFpvSettingsSummary(settings);
  return (
    <div className="border-border/50 flex items-center gap-3 border-t pt-3">
      <div className="min-w-0 flex-1">
        <p className="text-foreground text-sm font-medium">
          {t("cameraSettings")}
        </p>
        <p className="text-muted-foreground mt-0.5 font-mono text-xs tabular-nums">
          {summary}
        </p>
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
          >
            {t("editCamera")}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          className="max-h-[70dvh] w-76 max-w-[calc(100vw-2rem)] overflow-y-auto px-4 pt-3 pb-2.5"
        >
          <FpvSettingsControls showExportHint={false} />
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** Expected video length: one traversal of the route at the chosen speed. */
export function FpvExportDuration({
  route,
  seamless = false,
}: {
  route: PolylineShape | null;
  seamless?: boolean;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const { unitSystem } = useMeasurementUnitSystem();
  const speedMps = useFpvSettings((state) => state.settings.speedMps);
  const path = useMemo(
    () => (route ? createVideoPath(route, seamless) : null),
    [route, seamless]
  );
  if (!path || speedMps <= 0) return null;
  return (
    <p className="text-muted-foreground font-mono text-xs tabular-nums">
      {t("estimatedDuration", {
        duration: formatFlythroughTime(videoTiming(path, speedMps).duration),
        speed: formatFpvSpeed(speedMps, unitSystem, t),
      })}
    </p>
  );
}
