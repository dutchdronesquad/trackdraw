import { SITE_FENCE_ID } from "@/lib/track/site-fence";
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
  /** The name without its collection prefix, as the catalog rows show it. */
  shortName: string;
  collection: string;
  dimensionsLabel: string;
  typeGroup: CatalogTypeGroupId;
}

/** Plural type groups shown in the catalog, in the order the design lists them. */
export const catalogTypeGroups = [
  { id: "gates", tools: ["gate"] },
  { id: "ladders", tools: ["ladder"] },
  { id: "towers", tools: ["tower"] },
  { id: "diveGates", tools: ["divegate"] },
  { id: "tunnels", tools: ["tunnel"] },
  { id: "barriers", tools: ["barrier"] },
  { id: "flags", tools: ["flag"] },
  { id: "outdoor", tools: ["tree", "hedge"] },
  { id: "gymEquipment", tools: ["gymbench", "vaultingbox"] },
  { id: "cones", tools: ["cone"] },
  { id: "markers", tools: ["startfinish", "label"] },
] as const satisfies readonly {
  id: string;
  tools: readonly CatalogPlacementToolId[];
}[];

export type CatalogTypeGroupId = (typeof catalogTypeGroups)[number]["id"];

/**
 * Sections that group catalog types in the rail. New physical families, such as
 * venue equipment or outdoor surroundings, get their own section here.
 */
export const catalogSections = [
  {
    id: "raceObstacles",
    groups: ["gates", "ladders", "towers", "diveGates", "tunnels", "barriers"],
  },
  { id: "venue", groups: ["gymEquipment", "outdoor"] },
  { id: "markers", groups: ["flags", "cones", "markers"] },
] as const satisfies readonly {
  id: string;
  groups: readonly CatalogTypeGroupId[];
}[];

export type CatalogSectionId = (typeof catalogSections)[number]["id"];

export function getCatalogTypeGroupId(
  toolId: CatalogPlacementToolId
): CatalogTypeGroupId {
  return (
    catalogTypeGroups.find(({ tools }) =>
      (tools as readonly CatalogPlacementToolId[]).includes(toolId)
    )?.id ?? "markers"
  );
}

function stripCollectionPrefix(name: string, collection: string) {
  const prefix = `${collection} `;
  return name.startsWith(prefix) && name.length > prefix.length
    ? name.slice(prefix.length)
    : name;
}

/** Groups entries by catalog type, keeping the design's type order. */
export function groupCatalogEntriesByType(entries: CatalogBrowserEntry[]) {
  return catalogTypeGroups
    .map(({ id }) => ({
      id,
      entries: entries.filter((item) => item.typeGroup === id),
    }))
    .filter(({ entries: groupEntries }) => groupEntries.length > 0);
}

/** Type and collection browsing share the exact same placement identities. */
export function getCatalogBrowserEntries(
  translateShapes: Translate,
  filters: {
    toolId?: CatalogPlacementToolId;
    typeGroup?: CatalogTypeGroupId;
    collection?: string;
    /** Any of these collections; an empty list means every collection. */
    collections?: readonly string[];
    query?: string;
  } = {}
): CatalogBrowserEntry[] {
  const terms = (filters.query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const entries = getTrackItemToolConfigs().flatMap((tool) => {
    // The existing per-tool picker only covers tools with multiple variants.
    // The common catalog also includes single-entry tools such as cones.
    if (tool.id === "polyline" || !tool.defaultCatalogEntryId) return [];
    const toolId = tool.id;
    const kindEntries = getCatalogEntriesByKind(toolId);
    if (filters.toolId && toolId !== filters.toolId) return [];
    return kindEntries.flatMap((entry) => {
      const typeGroup: CatalogTypeGroupId =
        entry.id === SITE_FENCE_ID ? "outdoor" : getCatalogTypeGroupId(toolId);
      if (filters.typeGroup && typeGroup !== filters.typeGroup) return [];
      const collection = entry.organization ?? "TrackDraw";
      if (filters.collection && collection !== filters.collection) return [];
      if (
        filters.collections?.length &&
        !filters.collections.includes(collection)
      )
        return [];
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
      return [
        {
          entry,
          toolId,
          name,
          shortName: stripCollectionPrefix(name, collection),
          collection,
          dimensionsLabel,
          typeGroup,
        },
      ];
    });
  });
  const order = catalogTypeGroups.map(({ id }) => id);
  // Array.prototype.sort is stable, so entries keep registry order within a type.
  return entries.sort(
    (a, b) => order.indexOf(a.typeGroup) - order.indexOf(b.typeGroup)
  );
}

/** Collections in catalog order, with how many current entries each holds. */
export function getCatalogCollections(entries: CatalogBrowserEntry[]) {
  const counts = new Map<string, number>();
  for (const { collection } of entries) {
    counts.set(collection, (counts.get(collection) ?? 0) + 1);
  }
  return [...counts].map(([id, count]) => ({ id, count }));
}

/** Groups entries by collection, keeping catalog order. */
export function groupCatalogEntriesByCollection(
  entries: CatalogBrowserEntry[]
) {
  return getCatalogCollections(entries).map(({ id }) => ({
    id,
    entries: entries.filter((item) => item.collection === id),
  }));
}
