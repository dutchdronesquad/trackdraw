import { Switch } from "@/components/ui/switch";
import {
  segmentButton,
  segmentGroup,
  type PreviewControlVariant,
} from "./control-styles";
import { Button } from "@/components/ui/button";
import {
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
  usePlanningGrid,
  usePresentationStore,
  type PresentationMode,
} from "@/store/presentation";

const ENVIRONMENTS: Array<{
  mode: PresentationMode;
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
}: {
  variant: PreviewControlVariant;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const mode = usePresentationStore((state) => state.mode);
  const setMode = usePresentationStore((state) => state.setMode);
  const safetyNets = usePresentationStore((state) => state.safetyNets);
  const setSafetyNets = usePresentationStore((state) => state.setSafetyNets);
  const showGrid = usePlanningGrid();
  const setShowGrid = usePresentationStore((state) =>
    state.mode === "hall" || state.mode === "alkmaar"
      ? state.setHallGrid
      : state.setOutdoorGrid
  );
  const overlay = variant === "overlay";
  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label={t("environment")}
        className={cn(
          "grid grid-cols-[auto_auto_auto] gap-0.5 p-0.5",
          segmentGroup[variant]
        )}
      >
        {ENVIRONMENTS.map(({ mode: option, labelKey, Icon }) => {
          const selected = mode === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => setMode(option)}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1 rounded-md font-medium transition-colors focus-visible:outline-none",
                "text-xs focus-visible:ring-2",
                segmentButton[variant]
              )}
            >
              <Icon
                className={cn("size-3.5", variant !== "drawer" && "hidden")}
                aria-hidden="true"
              />
              {t(labelKey)}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label={t("locations")}>
        <p className="mb-1 text-xs font-medium opacity-70">{t("locations")}</p>
        <button
          type="button"
          className={cn(
            "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs font-medium",
            segmentButton[variant]
          )}
          aria-pressed={mode === "alkmaar"}
          onClick={() => setMode("alkmaar")}
        >
          <MapPin className="size-3.5" aria-hidden="true" />
          {t("alkmaar")}
        </button>
      </div>
      {mode === "alkmaar" && (
        <label
          className={cn(
            "flex cursor-pointer items-center justify-between gap-2 font-medium",
            overlay && "px-2 text-xs",
            variant === "drawer" && "min-h-11 px-2"
          )}
        >
          {t("safetyNets")}
          <Switch
            aria-label={t("safetyNets")}
            checked={safetyNets}
            onCheckedChange={setSafetyNets}
          />
        </label>
      )}
      {mode !== "design" &&
        (variant === "menu" ? (
          <label className="flex cursor-pointer items-center justify-between gap-2 font-medium">
            {t("environmentPlanningGrid")}
            <Switch
              checked={showGrid}
              onCheckedChange={setShowGrid}
              aria-label={t("environmentPlanningGrid")}
            />
          </label>
        ) : (
          <Button
            type="button"
            variant="outline"
            aria-pressed={showGrid}
            onClick={() => setShowGrid(!showGrid)}
            className={cn(
              "w-full justify-start",
              !overlay && "h-11",
              overlay &&
                "border-white/16 bg-white/5 text-sky-50 hover:bg-white/12 hover:text-white",
              showGrid &&
                (overlay
                  ? "border-sky-200/50 bg-sky-200/15 hover:bg-sky-200/20"
                  : "border-brand-primary/60 bg-brand-primary/38 text-foreground hover:bg-brand-primary/38 hover:text-foreground")
            )}
          >
            <Grid3x3 className="size-3.5" aria-hidden="true" />
            {t("environmentPlanningGrid")}
            <span
              aria-hidden="true"
              className={cn(
                "ml-auto size-2 rounded-full",
                showGrid ? "bg-current" : "border border-current opacity-40"
              )}
            />
          </Button>
        ))}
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
  const mode = usePresentationStore((state) => state.mode);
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
        className="w-64 rounded-xl border-sky-200/16 bg-slate-950/88 p-3 text-sky-50/92 shadow-[0_12px_32px_rgba(15,23,42,0.32)] backdrop-blur-md"
      >
        <p className="mb-2 text-xs font-medium text-sky-50/70">
          {t("environment")}
        </p>
        <PreviewEnvironmentSwitch variant="overlay" />
        <p className="mt-3.5 mb-2 text-xs font-medium text-sky-50/70">
          {tMarkers("label")}
        </p>
        <GroundMarkerSettings variant="overlay" />
      </PopoverContent>
    </Popover>
  );
}
