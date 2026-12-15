import { useRef, useState, type RefObject } from "react";
import { useTranslations } from "use-intl";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, LayoutGrid, Search, X } from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import {
  catalogSections,
  catalogTypeGroups,
  getCatalogBrowserEntries,
  getCatalogCollections,
  groupCatalogEntriesByCollection,
  groupCatalogEntriesByType,
  type CatalogBrowserEntry,
  type CatalogTypeGroupId,
} from "@/lib/editor/placement-catalog";
import type { EditorTool, Translate } from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { CatalogCollectionFilter } from "./CatalogCollectionFilter";
import { iconForCatalogEntry, iconForTool } from "./tool-icons";
import { useArmedCatalogEntryId } from "./useRecentPlacements";
import { cn } from "@/lib/utils";

export function typeGroupIcon(id: CatalogTypeGroupId, className: string) {
  const group = catalogTypeGroups.find((item) => item.id === id)!;
  return iconForTool(group.tools[0], className);
}

function CatalogRow({
  item,
  armed,
  showCollection,
  onPick,
  onKeyDown,
}: {
  item: CatalogBrowserEntry;
  armed: boolean;
  showCollection: boolean;
  onPick: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      data-catalog-row
      aria-pressed={armed}
      onClick={onPick}
      onKeyDown={onKeyDown}
      className={cn(
        "focus-visible:ring-ring grid min-h-13 w-full cursor-pointer grid-cols-[2rem_minmax(0,1fr)_auto_1.25rem] items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
        armed ? "bg-brand-primary/8" : "hover:bg-muted focus-visible:bg-muted"
      )}
    >
      <span
        className={cn(
          "grid size-8 place-items-center rounded-[9px] border",
          armed
            ? "bg-brand-primary/14 text-brand-primary border-transparent"
            : "border-border text-foreground"
        )}
      >
        {iconForCatalogEntry(item.entry, item.toolId, "size-4")}
      </span>
      <span className="min-w-0">
        <strong className="block truncate text-[13.5px] font-medium">
          {item.shortName}
        </strong>
        {showCollection && (
          <span className="text-muted-foreground mt-px block truncate text-xs">
            {item.collection}
          </span>
        )}
      </span>
      <span className="text-muted-foreground text-right text-xs tabular-nums">
        {item.dimensionsLabel}
      </span>
      {armed ? (
        <span className="bg-brand-primary dark:text-background grid size-5 place-items-center rounded-full text-white">
          <Check className="size-3" />
        </span>
      ) : (
        <span />
      )}
    </button>
  );
}

export function CatalogDialog({
  open,
  onOpenChange,
  onSelect,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (tool: EditorTool, id: TrackElementCatalogId) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("editor.catalog");
  const common = useTranslations("common");
  const shapes = useTranslations("shapes") as unknown as Translate;
  const armedId = useArmedCatalogEntryId();
  const [typeGroup, setTypeGroup] = useState<CatalogTypeGroupId | "">("");
  const [collections, setCollections] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const allEntries = getCatalogBrowserEntries(shapes);
  const typeCounts = new Map(
    groupCatalogEntriesByType(allEntries).map(({ id, entries }) => [
      id,
      entries.length,
    ])
  );
  // Chip counts follow the chosen type and search, but not the chips themselves.
  const inScope = getCatalogBrowserEntries(shapes, {
    query,
    typeGroup: typeGroup || undefined,
  });
  const collectionOptions = getCatalogCollections(allEntries).map(({ id }) => ({
    id,
    count: inScope.filter((item) => item.collection === id).length,
  }));
  const results = inScope.filter(
    (item) => !collections.length || collections.includes(item.collection)
  );
  // A single type is grouped by collection; all items are grouped by type.
  const groups = typeGroup
    ? groupCatalogEntriesByCollection(results)
    : groupCatalogEntriesByType(results).map(({ id, entries }) => ({
        id: t(`groups.${id}`),
        entries,
      }));
  const ordered = groups.flatMap(({ entries }) => entries);
  const typeLabel = typeGroup ? t(`groups.${typeGroup}`) : t("all");

  const focusRow = (index: number) => {
    resultsRef.current
      ?.querySelectorAll<HTMLButtonElement>("[data-catalog-row]")
      [index]?.focus();
  };
  const rowKeyDown =
    (index: number) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      focusRow(
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? ordered.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + ordered.length) %
              ordered.length
      );
    };
  const pick = (item: CatalogBrowserEntry) => {
    onSelect(item.toolId, item.entry.id);
    onOpenChange(false);
  };

  const navButton = (
    key: string,
    label: string,
    count: number,
    current: boolean,
    onClick: () => void,
    icon: React.ReactNode
  ) => (
    <button
      key={key}
      type="button"
      aria-current={current ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "flex h-8 w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13.5px] transition-colors",
        current
          ? "bg-brand-primary/10 text-foreground font-medium"
          : "text-muted-foreground hover:text-foreground hover:bg-muted"
      )}
    >
      <span
        className={cn(
          "grid w-4 place-items-center",
          current ? "text-brand-primary" : "text-muted-foreground"
        )}
      >
        {icon}
      </span>
      <span className="flex-1">{label}</span>
      <span className="text-muted-foreground text-[11.5px] tabular-nums opacity-80">
        {count}
      </span>
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay className="bg-slate-950/10 backdrop-blur-sm" />
        <DialogPrimitive.Content
          // A fixed size keeps the dialog still while browsing and searching.
          className="border-border/50 bg-card/97 fixed top-1/2 left-1/2 z-50 flex h-[min(40rem,calc(100dvh-4rem))] w-[min(62.5rem,calc(100vw-2.5rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-4xl border p-0 shadow-[0_24px_80px_rgba(15,23,42,0.10)] backdrop-blur"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocusRef.current?.focus();
          }}
          onKeyDown={(event) => {
            // Catalog keys must never reach canvas shortcuts or undo/redo.
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              onOpenChange(false);
              return;
            }
            if (event.key === "/" && event.target !== searchRef.current) {
              event.preventDefault();
              searchRef.current?.focus();
            }
            if (
              event.key === "ArrowDown" &&
              event.target === searchRef.current
            ) {
              event.preventDefault();
              focusRow(0);
            }
          }}
        >
          <div className="shrink-0 px-8 pt-6 pb-4">
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1 pr-6">
                <DialogTitle className="text-foreground text-[1.25rem] font-semibold tracking-[-0.02em]">
                  {t("title")}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground mt-1.5 max-w-none text-sm leading-relaxed">
                  {t("description")}
                </DialogDescription>
              </div>
              <label className="border-border bg-background text-muted-foreground mt-0.5 mr-2 flex h-9 w-65 shrink-0 items-center gap-2 rounded-[10px] border px-2.5">
                <Search className="size-4 shrink-0" />
                <input
                  ref={searchRef}
                  aria-label={t("searchLabel")}
                  placeholder={t("search")}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 border-0 bg-transparent text-[13px] outline-none"
                />
                <Kbd className="font-mono text-[11px]">/</Kbd>
              </label>
              <DialogPrimitive.Close
                className="text-muted-foreground/75 hover:text-foreground hover:bg-muted shrink-0 cursor-pointer rounded-full p-1.5 transition-colors"
                aria-label={common("actions.close")}
              >
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>
          </div>
          <div className="border-border/30 grid min-h-0 flex-1 grid-cols-[15rem_minmax(0,1fr)] border-t">
            <nav
              aria-label={t("types")}
              className="border-border/30 flex min-h-0 flex-col gap-0.5 overflow-y-auto border-r px-3 pt-4 pb-5"
            >
              {navButton(
                "all",
                t("all"),
                allEntries.length,
                !typeGroup,
                () => setTypeGroup(""),
                <LayoutGrid className="size-3.75" />
              )}
              {catalogSections.map((section) => (
                <div key={section.id} className="flex flex-col gap-0.5">
                  <p className="text-muted-foreground mx-2.5 mt-3.5 mb-1 text-[11px] font-semibold tracking-[0.08em] uppercase">
                    {t(`sections.${section.id}`)}
                  </p>
                  {section.groups.map((id) =>
                    navButton(
                      id,
                      t(`groups.${id}`),
                      typeCounts.get(id) ?? 0,
                      typeGroup === id,
                      () => setTypeGroup(id),
                      typeGroupIcon(id, "size-3.75")
                    )
                  )}
                </div>
              ))}
            </nav>
            <div className="flex min-h-0 min-w-0 flex-col">
              <CatalogCollectionFilter
                collections={collectionOptions}
                selected={collections}
                onChange={setCollections}
              />
              <div
                ref={resultsRef}
                className="min-h-0 flex-1 overflow-y-auto px-5 pt-3.5 pb-4"
              >
                {results.length ? (
                  <>
                    <p className="mx-1 mb-2 flex items-baseline gap-2 text-sm font-semibold">
                      {typeLabel}
                      <span className="text-muted-foreground text-xs font-normal">
                        {t("itemCount", { count: results.length })}
                      </span>
                    </p>
                    {groups.map(({ id, entries }, groupIndex) => (
                      <div key={id} className="flex flex-col gap-0.5">
                        <p
                          className={cn(
                            "text-muted-foreground mx-2.5 mb-1 text-xs font-medium",
                            groupIndex === 0 ? "mt-1" : "mt-4"
                          )}
                        >
                          {id}
                        </p>
                        {entries.map((item) => (
                          <CatalogRow
                            key={item.entry.id}
                            item={item}
                            armed={armedId === item.entry.id}
                            showCollection={!typeGroup}
                            onPick={() => pick(item)}
                            onKeyDown={rowKeyDown(ordered.indexOf(item))}
                          />
                        ))}
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1.5 pb-10 text-center">
                    <span className="bg-muted text-muted-foreground mb-1.5 grid size-11 place-items-center rounded-[14px]">
                      <Search className="size-5" />
                    </span>
                    <strong className="text-sm font-semibold">
                      {t("emptyTitle")}
                    </strong>
                    <span className="text-muted-foreground max-w-80 text-[13px]">
                      {t("empty")}
                    </span>
                    <div className="mt-2.5 flex gap-2">
                      {collections.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCollections([])}
                          className="border-border bg-background hover:bg-muted h-8 cursor-pointer rounded-[10px] border px-3 text-[12.5px]"
                        >
                          {t("searchAllCollections")}
                        </button>
                      )}
                      {query && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuery("");
                            searchRef.current?.focus();
                          }}
                          className="border-border bg-background hover:bg-muted h-8 cursor-pointer rounded-[10px] border px-3 text-[12.5px]"
                        >
                          {t("clearSearch")}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="border-border/30 text-muted-foreground flex shrink-0 items-center gap-3.5 border-t px-6 pt-2.5 pb-3.5 text-xs">
                <span className="min-w-0 truncate">
                  {t.rich(collections.length ? "scopeSome" : "scopeAll", {
                    type: typeLabel,
                    collections: collections.join(", "),
                    b: (chunks) => (
                      <b className="text-foreground font-medium">{chunks}</b>
                    ),
                  })}
                </span>
                <span className="ml-auto shrink-0">
                  <Kbd className="font-mono text-[10.5px]">↑</Kbd>{" "}
                  <Kbd className="font-mono text-[10.5px]">↓</Kbd>{" "}
                  {t("keyMove")}
                </span>
                <span className="shrink-0">
                  <Kbd className="font-mono text-[10.5px]">{t("enterKey")}</Kbd>{" "}
                  {t("keyPlace")}
                </span>
                <span className="shrink-0">
                  <Kbd className="font-mono text-[10.5px]">
                    {t("escapeKey")}
                  </Kbd>{" "}
                  {t("keyClose")}
                </span>
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
