import { cn } from "@/lib/utils";
import { previewControlGroup } from "@/components/canvas/preview3d/control-styles";
import { memo } from "react";
import { Eye, ChevronDown } from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { PreviewEnvironmentSwitch } from "@/components/canvas/preview3d/presentation-control";
import { GroundMarkerSettings } from "@/components/canvas/preview3d/ground-marker-controls";
import ViewModeSwitch, { type SplitViewOption } from "./ViewModeSwitch";
import type { EditorView } from "@/lib/editor/view";

export const CanvasViewControl = memo(function CanvasViewControl({
  tab,
  onTabChange,
  splitView,
  showNumbers,
  onShowNumbers,
}: {
  tab: EditorView;
  onTabChange: (value: EditorView) => void;
  splitView: SplitViewOption;
  showNumbers: boolean;
  onShowNumbers: (value: boolean) => void;
}) {
  const t = useTranslations("editor.preview3dOverlay");
  const numbers = useTranslations(
    "editor.mobilePanels.viewControls.controls.obstacleNumbers"
  );
  const inPreview = tab === "3d" && !splitView.active;
  return (
    <div
      className={cn(
        "absolute top-3 left-3 z-30 flex items-center gap-1 select-none motion-safe:transition-[translate,background-color,border-color,box-shadow] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.25,0.8,0.25,1)]",
        inPreview
          ? [
              previewControlGroup,
              "text-sky-50 [--background:rgb(255_255_255/0.18)] [--border:rgb(255_255_255/0.20)] [--foreground:var(--color-white)] [--muted-foreground:var(--color-sky-100)] [--muted:rgb(255_255_255/0.10)] @max-[800px]/studio3d:flex-col",
            ]
          : "border-border bg-card h-9 translate-x-5 translate-y-5 rounded-lg border px-1 shadow-sm"
      )}
    >
      <ViewModeSwitch
        value={tab}
        onValueChange={onTabChange}
        splitView={splitView}
        size="desktop"
        className={cn(
          "hidden p-0 lg:flex",
          inPreview
            ? "h-9 bg-transparent backdrop-blur-none @max-[800px]/studio3d:h-auto @max-[800px]/studio3d:flex-col"
            : "h-7"
        )}
      />
      <div className="bg-border hidden h-4 w-px lg:block @max-[800px]/studio3d:h-px @max-[800px]/studio3d:w-9" />
      <Popover>
        <PopoverTrigger
          title={t("view")}
          className={cn(
            "group hover:bg-muted data-[state=open]:bg-muted focus-visible:ring-ring flex items-center gap-1 rounded-md px-2 text-xs font-medium focus-visible:ring-2 @max-[800px]/studio3d:w-12 @max-[800px]/studio3d:justify-center",
            inPreview ? "h-9" : "h-7"
          )}
        >
          <Eye className="size-3.5" />
          <span className="@max-[800px]/studio3d:sr-only">{t("view")}</span>
          <ChevronDown className="size-3 group-data-[state=open]:rotate-180 motion-safe:transition-transform motion-safe:duration-200 @max-[800px]/studio3d:hidden" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          aria-label={t("view")}
          className="w-64 space-y-2.5 p-3 text-xs data-[state=closed]:duration-100 data-[state=open]:duration-[180ms] data-[state=open]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none!"
        >
          <label className="flex cursor-pointer items-center justify-between gap-2 font-medium">
            {numbers("label")}
            <Switch
              aria-label={numbers("label")}
              checked={showNumbers}
              onCheckedChange={onShowNumbers}
            />
          </label>
          {(tab === "3d" || splitView.active) && (
            <>
              <div className="border-border space-y-1.5 border-t pt-2.5">
                <p className="font-medium">{t("environment")}</p>
                <PreviewEnvironmentSwitch variant="menu" />
              </div>
              <div className="space-y-1.5">
                <p className="font-medium">{t("groundMarkers.label")}</p>
                <GroundMarkerSettings variant="menu" />
              </div>
            </>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
});
