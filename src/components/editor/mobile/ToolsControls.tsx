import { PencilLine, Redo2, Undo2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { MobileCatalog } from "./MobileCatalog";
import type { EditorTool } from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import type { EditorViewportTab } from "./Panels";

interface ToolsControlsProps {
  lineIds?: string[];
  onEditLine?: (id: string) => void;
  activeTool: EditorTool;
  activePlacementElementId: Partial<Record<EditorTool, TrackElementCatalogId>>;
  canRedo: boolean;
  canUndo: boolean;
  tab: EditorViewportTab;
  onRedo: () => void;
  onSelectPlacementElement: (
    tool: EditorTool,
    id: TrackElementCatalogId
  ) => void;
  onSelectTool: (tool: EditorTool) => void;
  onUndo: () => void;
}

export function ToolsControls({
  lineIds = [],
  onEditLine,
  activeTool,
  canRedo,
  canUndo,
  tab,
  onRedo,
  onSelectPlacementElement,
  onSelectTool,
  onUndo,
}: ToolsControlsProps) {
  const editor = useTranslations("editor");
  const common = useTranslations("common");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Button
          className="min-h-12"
          variant="outline"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 className="size-4" />
          {activeTool === "polyline"
            ? editor("drawingBar.undo")
            : common("actions.undo")}
        </Button>
        <Button
          className="min-h-12"
          variant="outline"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2 className="size-4" />
          {editor("header.redo")}
        </Button>
      </div>
      {onEditLine &&
        lineIds.map((id, index) => (
          <Button
            key={id}
            variant="outline"
            className="min-h-11 w-full"
            onClick={() => onEditLine(id)}
          >
            <PencilLine />
            {editor("mobileLine.edit")}
            {lineIds.length > 1 ? " " + (index + 1) : ""}
          </Button>
        ))}
      {tab === "2d" && (
        <MobileCatalog
          activeTool={activeTool}
          onSelectPlacementElement={onSelectPlacementElement}
          onSelectTool={onSelectTool}
        />
      )}
    </div>
  );
}
