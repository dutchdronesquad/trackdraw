import {
  getCatalogEntriesByKind,
  getTrackElementCatalogName,
  getTrackElementCatalogDimensionsLabel,
  type TrackElementCatalogEntry,
  type TrackElementCatalogId,
} from "@/lib/track/elements/catalog";
import {
  getCatalogPlacementToolConfigs,
  getTrackItemToolConfigs,
  type CatalogPlacementToolId,
  type Translate,
} from "@/lib/track/items/registry";
import { getToolLabel, type EditorTool } from "@/lib/editor/tool-registry";

export interface CatalogPlacementViewModel {
  defaultEntryId: TrackElementCatalogId;
  entries: TrackElementCatalogEntry[];
  label: string;
  toolId: CatalogPlacementToolId;
}

export const catalogPlacementViewModels: CatalogPlacementViewModel[] =
  getCatalogPlacementToolConfigs().map((tool) => ({
    defaultEntryId: tool.defaultCatalogEntryId,
    entries: getCatalogEntriesByKind(tool.id),
    label: tool.label,
    toolId: tool.id,
  }));

export const catalogPlacementByTool = Object.fromEntries(
  catalogPlacementViewModels.map((viewModel) => [viewModel.toolId, viewModel])
) as Partial<Record<EditorTool, CatalogPlacementViewModel>>;

export const catalogPlacementToolIds: EditorTool[] =
  catalogPlacementViewModels.map((viewModel) => viewModel.toolId);

export interface CatalogBrowserEntry {
  entry: TrackElementCatalogEntry;
  toolId: CatalogPlacementToolId;
  name: string;
  collection: string;
  dimensionsLabel: string;
}

/** Type and collection browsing share the exact same placement identities. */
export function getCatalogBrowserEntries(
  translateShapes: Translate,
  filters: {
    toolId?: CatalogPlacementToolId;
    collection?: string;
    query?: string;
  } = {}
): CatalogBrowserEntry[] {
  const terms = (filters.query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  return getTrackItemToolConfigs().flatMap((tool) => {
    // The existing per-tool picker only covers tools with multiple variants.
    // The common catalog also includes single-entry tools such as cones.
    if (tool.id === "polyline" || !tool.defaultCatalogEntryId) return [];
    const toolId = tool.id;
    const entries = getCatalogEntriesByKind(toolId);
    if (filters.toolId && toolId !== filters.toolId) return [];
    return entries.flatMap((entry) => {
      const collection = entry.organization ?? "TrackDraw";
      if (filters.collection && collection !== filters.collection) return [];
      const name = getTrackElementCatalogName(entry, translateShapes);
      const dimensionsLabel = getTrackElementCatalogDimensionsLabel(
        entry,
        translateShapes
      );
      // Match the labels users see as well as the original product name and tags.
      const searchable = [
        name,
        getToolLabel(toolId, translateShapes),
        entry.name,
        collection,
        dimensionsLabel,
        ...entry.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!terms.every((term) => searchable.includes(term))) return [];
      return [{ entry, toolId, name, collection, dimensionsLabel }];
    });
  });
}
