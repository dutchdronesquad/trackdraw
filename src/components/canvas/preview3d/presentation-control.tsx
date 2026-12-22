import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatCompactFieldSize, formatMeasurement } from "@/lib/track/units";
import { alkmaarDimensions } from "@/lib/track/alkmaar";
import { Switch } from "@/components/ui/switch";
import type { PreviewControlVariant } from "./control-styles";
import { useEditor } from "@/store/editor";
import {
  Check,
  ChevronDown,
  Grid3x3,
  Warehouse,
  MapPin,
  Layers,
  Sun,
  Triangle,
} from "lucide-react";
import { GroundMarkerSettings } from "./ground-marker-controls";
import { useTranslations } from "use-intl";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobileLayout } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import {
  useEnvironmentMode,
  usePlanningGrid,
  usePresentationStore,
  type PresentationMode,
} from "@/store/presentation";

const ENVIRONMENTS: Array<{
  mode: Exclude<PresentationMode, "alkmaar">;
  labelKey: "environmentGrid" | "environmentDaylight" | "environmentSportsHall";
  Icon: typeof Sun;
}> = [
  { mode: "design", labelKey: "environmentGrid", Icon: Grid3x3 },
  { mode: "outdoor", labelKey: "environmentDaylight", Icon: Sun },
  { mode: "hall", labelKey: "environmentSportsHall", Icon: Warehouse },
];

/**
 * Environment selector. The overlay variant sits on the 3D
 * glass; the drawer variant follows the mobile View panel.
 */
export function PreviewEnvironmentSwitch({
  variant,
  readOnly = false,
}: {
  readOnly?: boolean;
  variant: PreviewControlVariant;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const mode = useEnvironmentMode();
  const setLocation = useEditor((s) => s.setLocation);
  const setMode = usePresentationStore((state) => state.setMode);
  const safetyNets = usePresentationStore((state) => state.safetyNets);
  const setSafetyNets = usePresentationStore((state) => state.setSafetyNets);
  const showGrid = usePlanningGrid();
  const setShowGrid = usePresentationStore((state) =>
    mode === "hall" || mode === "alkmaar"
      ? state.setHallGrid
      : state.setOutdoorGrid
  );
  const { unitSystem } = useMeasurementUnitSystem();
  const venue = mode === "alkmaar";
  const heading =
    "mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70";
  const option = cn(
    "flex w-full items-center gap-2 rounded-md px-2 text-left text-xs font-medium focus-visible:ring-2 cursor-pointer disabled:cursor-default",
    variant === "drawer" ? "min-h-11" : "min-h-8",
    variant === "overlay"
      ? "hover:bg-white/10 aria-pressed:bg-white/15"
      : "hover:bg-muted aria-pressed:bg-brand-primary/15"
  );
  return (
    <div className="space-y-2.5">
      {(!readOnly || !venue) && (
        <div role="group" aria-label={t("scenes")}>
          <p className={heading}>{t("scenes")}</p>
          {ENVIRONMENTS.map(({ mode: scene, labelKey, Icon }) => (
            <button
              type="button"
              className={option}
              key={scene}
              aria-pressed={mode === scene}
              onClick={() => {
                setMode(scene);
                if (venue && !readOnly) setLocation(undefined);
              }}
            >
              <Icon className="size-4" aria-hidden="true" />
              {t(labelKey)}
              {mode === scene && (
                <Check className="ml-auto size-4" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      )}
      {(!readOnly || venue) && (
        <div role="group" aria-label={t("locations")}>
          <p className={heading}>{t("locations")}</p>
          <button
            type="button"
            className={cn(option, "py-2")}
            disabled={readOnly}
            aria-pressed={venue}
            onClick={() => setLocation("alkmaar")}
          >
            <MapPin className="size-4" aria-hidden="true" />
            <span>
              {t("alkmaar")}
              <span
                aria-hidden="true"
                className="block text-[11px] font-normal opacity-75"
              >
                {t("locationSize", {
                  size: formatCompactFieldSize(
                    alkmaarDimensions.width,
                    alkmaarDimensions.height,
                    unitSystem
                  ),
                  height: formatMeasurement(
                    alkmaarDimensions.ceilingHeight,
                    unitSystem
                  ),
                })}
              </span>
            </span>
            {venue && <Check className="ml-auto size-4" aria-hidden="true" />}
          </button>
          {!readOnly && (
            <p className="mt-1 px-2 text-[11px] leading-4 opacity-70">
              {t("locationHint")}
            </p>
          )}
        </div>
      )}
      {mode !== "design" && (
        <div className="border-t border-current/15 pt-1 text-xs font-medium">
          <label className="flex min-h-9 cursor-pointer items-center justify-between gap-2 px-2">
            {t("environmentPlanningGrid")}
            <Switch
              aria-label={t("environmentPlanningGrid")}
              checked={showGrid}
              onCheckedChange={setShowGrid}
            />
          </label>
          {venue && (
            <label className="flex min-h-9 cursor-pointer items-center justify-between gap-2 px-2">
              {t("safetyNets")}
              <Switch
                aria-label={t("safetyNets")}
                checked={safetyNets}
                onCheckedChange={setSafetyNets}
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Desktop View menu in the 3D viewport. Phones reach the same switch through
 * the View panel in the bottom navigation.
 */
export function PreviewViewControl() {
  const t = useTranslations("editor.preview3dOverlay");
  const tMarkers = useTranslations("editor.preview3dOverlay.groundMarkers");
  const mode = useEnvironmentMode();
  const groundMarkers = usePresentationStore((state) => state.groundMarkers);
  const mobileLayout = useIsMobileLayout();
  if (mobileLayout) return null;
  const StateIcon =
    mode === "alkmaar"
      ? MapPin
      : (ENVIRONMENTS.find((option) => option.mode === mode)?.Icon ?? Grid3x3);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="absolute top-3 left-3 z-20 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-sky-200/16 bg-slate-950/72 pr-2 pl-2.5 text-[13px] font-medium text-sky-50/90 shadow-[0_12px_32px_rgba(15,23,42,0.28)] backdrop-blur-md transition-colors select-none hover:bg-slate-900/80 hover:text-white focus-visible:ring-2 focus-visible:ring-sky-200/60 focus-visible:outline-none data-[state=open]:ring-2 data-[state=open]:ring-sky-300/50"
        >
          <Layers className="size-4" aria-hidden="true" />
          {t("view")}
          <span className="flex items-center gap-1 border-l border-white/14 pl-2 text-sky-50/70">
            <StateIcon className="size-3.5" aria-hidden="true" />
            {groundMarkers === "auto" ? (
              // The cone tool's icon: markers are drawn as standard cones.
              <Triangle
                className="size-3.5 fill-orange-400/80 text-orange-400"
                aria-hidden="true"
              />
            ) : null}
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        className="max-h-[var(--radix-popover-content-available-height)] w-72 overflow-y-auto rounded-xl border-sky-200/16 bg-slate-950/88 p-3 text-sky-50/92 shadow-[0_12px_32px_rgba(15,23,42,0.32)] backdrop-blur-md"
      >
        <p className="mb-2 text-xs font-medium text-sky-50/70">
          {t("environment")}
        </p>
        <PreviewEnvironmentSwitch variant="overlay" readOnly />
        <p className="mt-3.5 mb-2 text-xs font-medium text-sky-50/70">
          {tMarkers("label")}
        </p>
        <GroundMarkerSettings variant="overlay" />
      </PopoverContent>
    </Popover>
  );
}
