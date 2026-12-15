import { useState } from "react";
import { useTranslations } from "use-intl";
import { Check, ChevronLeft, ChevronRight, Repeat, Search } from "lucide-react";
import {
  catalogSections,
  getCatalogBrowserEntries,
  getCatalogCollections,
  groupCatalogEntriesByCollection,
  type CatalogBrowserEntry,
  type CatalogTypeGroupId,
} from "@/lib/editor/placement-catalog";
import {
  getToolLabel,
  type EditorTool,
  type Translate,
} from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { cn } from "@/lib/utils";
import { typeGroupIcon } from "../CatalogDialog";
import { CatalogCollectionFilter } from "../CatalogCollectionFilter";
import { iconForCatalogEntry, iconForTool } from "../tool-icons";
import {
  useArmedCatalogEntryId,
  useRecentPlacements,
} from "../useRecentPlacements";

const rowClassName =
  "border-border text-foreground flex min-h-13 w-full cursor-pointer items-center gap-3 border-b px-1 py-1.5 text-left last:border-b-0";

const sectionLabelClassName =
  "text-muted-foreground mx-1 mt-3.5 mb-0.5 text-[11px] font-semibold tracking-[0.08em] uppercase";

function RowIcon({
  children,
  armed = false,
}: {
  children: React.ReactNode;
  armed?: boolean;
}) {
  return (
    <span
      className={cn(
        "grid size-8.5 shrink-0 place-items-center rounded-[10px] border",
        armed
          ? "bg-brand-primary/14 text-brand-primary border-transparent"
          : "border-border"
      )}
    >
      {children}
    </span>
  );
}

function SearchField({
  label,
  placeholder = label,
  value,
  onChange,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="border-border bg-background text-muted-foreground mb-2 flex h-10 items-center gap-2 rounded-xl border px-2.5">
      <Search className="size-4 shrink-0" />
      <input
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 border-0 bg-transparent text-base outline-none"
      />
    </label>
  );
}

/** Canvas actions, the last placed item and the catalog inside mobile Tools. */
export function MobileCatalog({
  activeTool,
  onSelectPlacementElement,
  onSelectTool,
}: {
  activeTool: EditorTool;
  onSelectPlacementElement: (
    tool: EditorTool,
    id: TrackElementCatalogId
  ) => void;
  onSelectTool: (tool: EditorTool) => void;
}) {
  const t = useTranslations("editor.catalog");
  const shapes = useTranslations("shapes") as unknown as Translate;
  const armedId = useArmedCatalogEntryId();
  const [lastPlaced] = useRecentPlacements();
  const [typeGroup, setTypeGroup] = useState<CatalogTypeGroupId | null>(null);
  const [collections, setCollections] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const allEntries = getCatalogBrowserEntries(shapes);
  const inScope = getCatalogBrowserEntries(shapes, {
    query,
    typeGroup: typeGroup ?? undefined,
  });
  const collectionOptions = getCatalogCollections(allEntries).map(({ id }) => ({
    id,
    count: inScope.filter((item) => item.collection === id).length,
  }));
  const results = inScope.filter(
    (item) => !collections.length || collections.includes(item.collection)
  );
  const pick = (item: CatalogBrowserEntry) =>
    onSelectPlacementElement(item.toolId, item.entry.id);

  const filter = (
    <CatalogCollectionFilter
      variant="mobile"
      collections={collectionOptions}
      selected={collections}
      onChange={setCollections}
    />
  );
  const empty = (
    <p className="text-muted-foreground px-1 py-6 text-sm">
      {t("emptyTitle")}. {t("empty")}
    </p>
  );

  const itemRow = (item: CatalogBrowserEntry, showCollection: boolean) => {
    const armed = armedId === item.entry.id;
    return (
      <button
        key={item.entry.id}
        type="button"
        aria-pressed={armed}
        onClick={() => pick(item)}
        className={rowClassName}
      >
        <RowIcon armed={armed}>
          {iconForCatalogEntry(item.entry, item.toolId, "size-4.25")}
        </RowIcon>
        <span className="min-w-0 flex-1">
          <strong
            className={cn(
              "block truncate text-sm font-medium",
              armed && "text-brand-primary"
            )}
          >
            {item.shortName}
          </strong>
          <span className="text-muted-foreground mt-px block truncate text-xs">
            {showCollection
              ? `${item.collection} · ${item.dimensionsLabel}`
              : item.dimensionsLabel}
          </span>
        </span>
        {armed && (
          <span className="bg-brand-primary dark:text-background grid size-5 shrink-0 place-items-center rounded-full text-white">
            <Check className="size-3" />
          </span>
        )}
      </button>
    );
  };

  if (typeGroup) {
    const title = t(`groups.${typeGroup}`);
    return (
      <div className="flex flex-col">
        <div className="mb-2.5 grid grid-cols-[40px_1fr_40px] items-center">
          <button
            type="button"
            aria-label={t("backToTypes")}
            onClick={() => {
              setTypeGroup(null);
              setQuery("");
            }}
            className="text-foreground grid size-10 cursor-pointer place-items-center rounded-xl"
          >
            <ChevronLeft className="size-5" />
          </button>
          <h3 className="text-center text-base font-semibold">{title}</h3>
          <span className="text-muted-foreground pr-1.5 text-right text-[11.5px] tabular-nums">
            {allEntries.filter((item) => item.typeGroup === typeGroup).length}
          </span>
        </div>
        <SearchField
          label={t("searchCollection", { collection: title })}
          value={query}
          onChange={setQuery}
        />
        {filter}
        {!results.length
          ? empty
          : groupCatalogEntriesByCollection(results).map(({ id, entries }) => (
              <div key={id}>
                <p className={sectionLabelClassName}>{id}</p>
                <div className="flex flex-col">
                  {entries.map((item) => itemRow(item, false))}
                </div>
              </div>
            ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="bg-muted grid grid-cols-3 gap-1 rounded-[14px] p-0.75">
        {(["select", "grab", "polyline"] as const).map((tool) => (
          <button
            key={tool}
            type="button"
            aria-pressed={activeTool === tool}
            onClick={() => onSelectTool(tool)}
            className={cn(
              "text-foreground flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[11px] text-[13px] font-medium",
              activeTool === tool &&
                "bg-background shadow-[0_1px_2px_rgb(0_0_0/0.1)]"
            )}
          >
            {iconForTool(tool, "size-4")}
            {tool === "select"
              ? getToolLabel("select", shapes)
              : tool === "grab"
                ? t("pan")
                : t("drawRoute")}
          </button>
        ))}
      </div>
      {lastPlaced && (
        <div className="border-border mt-3 flex items-center gap-3 rounded-[14px] border py-2 pr-2 pl-2.5">
          <span className="bg-brand-primary/14 text-brand-primary grid size-9 shrink-0 place-items-center rounded-[10px]">
            {iconForCatalogEntry(lastPlaced.entry, lastPlaced.toolId, "size-5")}
          </span>
          <span className="min-w-0 flex-1 text-left">
            <strong className="block truncate text-sm font-medium">
              {lastPlaced.shortName}
            </strong>
            <span className="text-muted-foreground mt-px block truncate text-xs">
              {t("lastPlaced", { collection: lastPlaced.collection })}
            </span>
          </span>
          <button
            type="button"
            aria-label={`${t("again")}: ${lastPlaced.shortName}`}
            onClick={() => pick(lastPlaced)}
            className="bg-brand-primary dark:text-background inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold text-white"
          >
            <Repeat className="size-3.5" />
            {t("again")}
          </button>
        </div>
      )}
      <div className="mt-4 flex min-h-0 flex-col">
        <p className="mx-0.5 mb-2 text-[13px] font-semibold">{t("title")}</p>
        <SearchField
          label={t("searchLabel")}
          placeholder={t("search")}
          value={query}
          onChange={setQuery}
        />
        {filter}
        {query ? (
          results.length ? (
            <div className="flex flex-col">
              {results.map((item) => itemRow(item, true))}
            </div>
          ) : (
            empty
          )
        ) : (
          catalogSections.map((section) => (
            <div key={section.id}>
              <p className={sectionLabelClassName}>
                {t(`sections.${section.id}`)}
              </p>
              <div className="flex flex-col">
                {section.groups.map((id) => {
                  const count = results.filter(
                    (item) => item.typeGroup === id
                  ).length;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!count}
                      onClick={() => setTypeGroup(id)}
                      className={cn(rowClassName, "disabled:opacity-50")}
                    >
                      <RowIcon>{typeGroupIcon(id, "size-4.25")}</RowIcon>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-sm font-medium">
                          {t(`groups.${id}`)}
                        </strong>
                        <span className="text-muted-foreground mt-px block truncate text-xs">
                          {t("itemCount", { count })}
                        </span>
                      </span>
                      <ChevronRight className="text-muted-foreground size-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
