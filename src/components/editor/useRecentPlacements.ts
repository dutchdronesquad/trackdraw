import { useTranslations } from "use-intl";
import {
  getCatalogBrowserEntries,
  type CatalogBrowserEntry,
} from "@/lib/editor/placement-catalog";
import {
  toolCatalogEntryIds,
  type Translate,
} from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { useEditor } from "@/store/editor";
import { usePlacementHistory } from "@/store/placement-history";

/** The catalog entry the canvas will place next, or null when nothing is armed. */
export function useArmedCatalogEntryId(): TrackElementCatalogId | null {
  const activeTool = useEditor((state) => state.ui.activeTool);
  const preset = useEditor(
    (state) => state.ui.activePlacementElementId[activeTool]
  );
  return preset ?? toolCatalogEntryIds[activeTool] ?? null;
}

export interface RecentPlacementItem extends CatalogBrowserEntry {
  active: boolean;
}

/** The last five placed catalog entries, newest first. */
export function useRecentPlacements(): RecentPlacementItem[] {
  const shapes = useTranslations("shapes") as unknown as Translate;
  const recent = usePlacementHistory((state) => state.recent);
  const armedId = useArmedCatalogEntryId();
  const entries = getCatalogBrowserEntries(shapes);
  return recent.flatMap((id) => {
    const item = entries.find(({ entry }) => entry.id === id);
    return item ? [{ ...item, active: armedId === id }] : [];
  });
}
