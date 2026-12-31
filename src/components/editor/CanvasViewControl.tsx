import { canvasControlGroup } from "@/components/canvas/control-styles";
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
  shortcutsOnly = false,
}: {
  tab: EditorView;
  onTabChange: (value: EditorView) => void;
  splitView?: SplitViewOption;
  showNumbers: boolean;
  onShowNumbers: (value: boolean) => void;
  readOnly?: boolean;
  /** The mobile editor has its own switch in the header and the dock. */
  shortcutsOnly?: boolean;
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
  if (shortcutsOnly) return null;
  return (
    <div
      className={cn(
        canvasControlGroup,
        "top-3 left-3 z-30 max-w-[calc(100%-1.5rem)] items-center gap-1 lg:max-w-[calc(100%-6rem)]",
        !standalone3D && "lg:top-8 lg:left-8"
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
