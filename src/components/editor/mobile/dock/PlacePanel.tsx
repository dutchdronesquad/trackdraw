import { LayoutGrid } from "lucide-react";
import { useTranslations } from "use-intl";
import { useEditor } from "@/store/editor";
import { cn } from "@/lib/utils";
import { CatalogTileIcon, getCatalogEntryIconId } from "../../catalog-icons";
import { useRecentPlacements } from "../../useRecentPlacements";
import { DockBar } from "./parts";
import type { DockControls } from "./types";

const tile =
  "text-muted-foreground focus-visible:ring-ring aria-pressed:bg-brand-primary/16 aria-pressed:text-foreground aria-pressed:ring-brand-primary/45 flex h-13 w-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs outline-none focus-visible:ring-2 aria-pressed:ring-1 aria-pressed:ring-inset";

/** The chosen obstacle stays active, so every tap on the field places one. */
export function PlacePanel({ controls }: { controls: DockControls }) {
  const t = useTranslations("editor.mobileDock");
  const recent = useRecentPlacements();
  return (
    <div className="dock-side:flex dock-side:flex-1 dock-side:pt-1.5 pt-3">
      <DockBar
        canUndo={controls.canUndo}
        undo={controls.undo}
        done={{ onClick: () => useEditor.getState().setActiveTool("select") }}
      >
        <div
          role="group"
          aria-label={t("place.tray")}
          className="dock-side:flex-wrap dock-side:overflow-visible dock-side:[mask-image:none] flex min-w-0 flex-1 [scrollbar-width:none] gap-1 overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(90deg,#000_calc(100%-18px),transparent)]"
        >
          <button type="button" className={tile} onClick={controls.openCatalog}>
            <span className="bg-muted text-foreground grid size-7.5 place-items-center rounded-lg">
              <LayoutGrid aria-hidden className="size-5" />
            </span>
            {t("place.all")}
          </button>
          {recent.map((item) => (
            <button
              key={item.entry.id}
              type="button"
              aria-pressed={item.active}
              aria-label={`${item.shortName}, ${item.dimensionsLabel}`}
              className={cn(tile)}
              onClick={() => {
                const editor = useEditor.getState();
                editor.setActivePlacementElementId(item.toolId, item.entry.id);
                editor.setActiveTool(item.toolId);
              }}
            >
              <CatalogTileIcon
                icon={getCatalogEntryIconId(item)}
                className="size-7.5"
              />
              <span className="max-w-full truncate px-1">{item.shortName}</span>
            </button>
          ))}
        </div>
      </DockBar>
    </div>
  );
}
