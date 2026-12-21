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
import { cn } from "@/lib/utils";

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
  return (
    <div
      className={cn(
        "border-border bg-card absolute z-30 flex h-9 items-center gap-1 rounded-lg border px-1 shadow-sm select-none",
        tab === "2d" || splitView.active ? "top-8 left-8" : "top-3 left-3"
      )}
    >
      <ViewModeSwitch
        value={tab}
        onValueChange={onTabChange}
        splitView={splitView}
        size="desktop"
        className="hidden h-7 bg-transparent p-0 lg:flex"
      />
      <div className="bg-border hidden h-4 w-px lg:block" />
      <Popover>
        <PopoverTrigger className="hover:bg-muted focus-visible:ring-ring flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium focus-visible:ring-2">
          <Eye className="size-3.5" />
          {t("view")}
          <ChevronDown className="size-3" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          aria-label={t("view")}
          className="w-64 space-y-3 p-3 text-xs"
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
              <div className="border-border space-y-2 border-t pt-3">
                <p className="font-medium">{t("environment")}</p>
                <PreviewEnvironmentSwitch variant="drawer" />
              </div>
              <div className="space-y-2">
                <p className="font-medium">{t("groundMarkers.label")}</p>
                <GroundMarkerSettings variant="drawer" />
              </div>
            </>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
});
