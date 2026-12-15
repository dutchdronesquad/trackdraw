import { LibraryBig, Redo2, Undo2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { RecentPlacements } from "../RecentPlacements";
import { iconForTool } from "../tool-icons";
import {
  getToolLabel,
  type EditorTool,
  type Translate,
} from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import type { EditorViewportTab } from "./Panels";

interface ToolsControlsProps {
  activeTool: EditorTool;
  activePlacementElementId: Partial<Record<EditorTool, TrackElementCatalogId>>;
  canRedo: boolean;
  canUndo: boolean;
  tab: EditorViewportTab;
  onOpenCatalog: () => void;
  onRedo: () => void;
  onSelectPlacementElement: (
    tool: EditorTool,
    id: TrackElementCatalogId
  ) => void;
  onSelectTool: (tool: EditorTool) => void;
  onUndo: () => void;
}

export function ToolsControls({
  activeTool,
  canRedo,
  canUndo,
  tab,
  onOpenCatalog,
  onRedo,
  onSelectPlacementElement,
  onSelectTool,
  onUndo,
}: ToolsControlsProps) {
  const t = useTranslations("editor.catalog");
  const editor = useTranslations("editor");
  const common = useTranslations("common");
  const shapes = useTranslations("shapes") as unknown as Translate;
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
          {common("actions.undo")}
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
      {tab === "2d" && (
        <>
          <div className="flex flex-wrap gap-2">
            {(["select", "grab", "polyline"] as const).map((tool) => (
              <Button
                className="min-h-12"
                key={tool}
                variant={activeTool === tool ? "secondary" : "ghost"}
                aria-pressed={activeTool === tool}
                onClick={() => onSelectTool(tool)}
              >
                {iconForTool(tool, "size-4")}
                {getToolLabel(tool, shapes)}
              </Button>
            ))}
          </div>
          <Button
            variant="outline"
            className="min-h-12 w-full justify-start"
            onClick={onOpenCatalog}
          >
            <LibraryBig className="size-4" />
            {t("title")}
          </Button>
          <RecentPlacements onSelect={onSelectPlacementElement} />
        </>
      )}
    </div>
  );
}
