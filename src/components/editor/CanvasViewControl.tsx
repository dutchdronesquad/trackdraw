import { previewControlGroup } from "@/components/canvas/preview3d/control-styles";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/AppTooltip";
import { memo, useEffect } from "react";
import { usePhoneBar } from "@/hooks/use-mobile";
import { isTypingInInput } from "@/lib/canvas/shared";
import { EnvironmentPicker } from "@/components/canvas/preview3d/presentation-control";
import { OverlayControls } from "@/components/canvas/preview3d/overlay-controls";
import ViewModeSwitch, { type SplitViewOption } from "./ViewModeSwitch";
import type { EditorView } from "@/lib/editor/view";

export const CanvasViewControl = memo(function CanvasViewControl({
  tab,
  onTabChange,
  splitView,
  showNumbers,
  onShowNumbers,
  readOnly,
}: {
  tab: EditorView;
  onTabChange: (value: EditorView) => void;
  splitView?: SplitViewOption;
  showNumbers: boolean;
  onShowNumbers: (value: boolean) => void;
  readOnly?: boolean;
}) {
  const phone = usePhoneBar();
  const standalone3D = tab === "3d" && !splitView?.active;
  const preview = tab === "3d" || !!splitView?.active;
  useEffect(() => {
    function switchView(event: KeyboardEvent) {
      if (
        !["1", "2", "3"].includes(event.key) ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        isTypingInInput(target) ||
        target?.closest("select,[role=dialog],[role=listbox],[role=menu]") ||
        document.querySelector("[aria-modal=true]")
      )
        return;
      if (event.key === "3") {
        if (splitView?.available) splitView.onSelect();
      } else onTabChange(event.key === "1" ? "2d" : "3d");
    }
    window.addEventListener("keydown", switchView);
    return () => window.removeEventListener("keydown", switchView);
  }, [onTabChange, splitView]);
  return (
    <div
      className={cn(
        "left-3 z-30 max-w-[calc(100%-1.5rem)] items-center gap-1 lg:max-w-[calc(100%-6rem)]",
        standalone3D
          ? [
              previewControlGroup,
              "lg:text-sky-50 lg:[--border:rgb(255_255_255/20%)] lg:[--foreground:white] lg:[--muted-foreground:#e0f2fe] lg:[--muted:rgb(255_255_255/16%)] lg:[--ring:#bae6fd]",
              "max-lg:bg-card max-lg:text-card-foreground max-lg:border-border max-lg:p-1 max-lg:shadow-sm max-lg:backdrop-blur-none",
            ]
          : "bg-card text-card-foreground border-border absolute top-3 flex rounded-xl border p-1 shadow-sm select-none lg:top-8 lg:left-8"
      )}
    >
      <ViewModeSwitch
        value={tab}
        onValueChange={onTabChange}
        splitView={splitView}
        phone={phone}
      />
      <div className="bg-border h-5 w-px shrink-0 [&:not(:has(+button))]:hidden" />
      <EnvironmentPicker preview={preview} readOnly={readOnly} />
      {!phone && (
        <div className="border-border flex shrink-0 items-center border-l pl-1">
          <TooltipProvider>
            <OverlayControls
              preview={preview}
              showNumbers={showNumbers}
              onShowNumbers={onShowNumbers}
            />
          </TooltipProvider>
        </div>
      )}
    </div>
  );
});
