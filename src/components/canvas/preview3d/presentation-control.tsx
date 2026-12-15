import { ChevronDown, Grid3x3, Layers, Sun } from "lucide-react";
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
  usePresentationStore,
  type PresentationMode,
} from "@/store/presentation";

const ENVIRONMENTS: Array<{
  mode: PresentationMode;
  labelKey: "environmentGrid" | "environmentDaylight";
  Icon: typeof Sun;
}> = [
  { mode: "design", labelKey: "environmentGrid", Icon: Grid3x3 },
  { mode: "outdoor", labelKey: "environmentDaylight", Icon: Sun },
];

/**
 * Grid or Daylight, as a segmented switch. The overlay variant sits on the 3D
 * glass; the drawer variant follows the mobile View panel.
 */
export function PreviewEnvironmentSwitch({
  variant,
}: {
  variant: "overlay" | "drawer";
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const mode = usePresentationStore((state) => state.mode);
  const setMode = usePresentationStore((state) => state.setMode);
  const overlay = variant === "overlay";
  return (
    <div
      role="group"
      aria-label={t("environment")}
      className={cn(
        "grid grid-cols-2 gap-0.5 p-0.5",
        overlay
          ? "rounded-lg bg-white/8"
          : "border-border/70 bg-sidebar/90 h-11 rounded-lg border"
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
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus-visible:outline-none",
              overlay
                ? cn(
                    "h-7 text-xs focus-visible:ring-2 focus-visible:ring-sky-200/60",
                    selected
                      ? "bg-white/16 text-white"
                      : "text-sky-50/70 hover:text-white"
                  )
                : cn(
                    "focus-visible:ring-ring/50 text-xs focus-visible:ring-2",
                    selected
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {t(labelKey)}
          </button>
        );
      })}
    </div>
  );
}

function GroundMarkerDots({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="5" cy="17" r="2" fill="currentColor" />
      <circle cx="12" cy="13" r="2" fill="currentColor" />
      <circle cx="19" cy="9" r="2" fill="currentColor" />
    </svg>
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
  const StateIcon = mode === "outdoor" ? Sun : Grid3x3;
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
              <GroundMarkerDots className="size-3.5 text-amber-300" />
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
        {groundMarkers === "auto" ? (
          <p className="-mx-3 mt-3 -mb-3 border-t border-white/8 px-3 py-2.5 text-xs text-sky-50/65">
            {tMarkers("projection")}
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
