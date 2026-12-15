import { X } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import {
  getTrackElementCatalogName,
  getTrackElementCatalogEntry,
} from "@/lib/track/elements/catalog";
import {
  toolCatalogEntryIds,
  type Translate,
} from "@/lib/editor/tool-registry";
import { useUiActions } from "@/store/actions";
import { useEditor } from "@/store/editor";
import { iconForTool } from "./tool-icons";

export function ElementPlacementControl() {
  const t = useTranslations("editor.catalog");
  const shapes = useTranslations("shapes") as unknown as Translate;
  const tool = useEditor((state) => state.ui.activeTool);
  const preset = useEditor((state) => state.ui.activePlacementElementId[tool]);
  const { setActiveTool } = useUiActions();
  const id = preset ?? toolCatalogEntryIds[tool];
  const entry = id ? getTrackElementCatalogEntry(id) : null;
  if (!entry) return null;
  return (
    <div className="pointer-events-none absolute inset-x-2 bottom-20 z-20 flex justify-center lg:bottom-3">
      <div className="bg-sidebar/95 border-border pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border py-1 pr-1 pl-3 shadow-lg backdrop-blur-md">
        {iconForTool(tool, "size-4 shrink-0")}
        <span role="status" className="min-w-0 truncate text-xs">
          {t("armed", { name: getTrackElementCatalogName(entry, shapes) })}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="min-h-10 shrink-0"
          aria-label={t("cancel")}
          onClick={() => setActiveTool("select")}
        >
          <span className="hidden lg:inline">{t("escapeKey")}</span>
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}
