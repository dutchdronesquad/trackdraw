import { useRef, useState, type RefObject } from "react";
import { useTranslations } from "use-intl";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, Search, X } from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import {
  catalogTypeGroups,
  getCatalogBrowserEntries,
  getCatalogCollections,
  groupCatalogEntriesByType,
  type CatalogBrowserEntry,
  type CatalogTypeGroupId,
} from "@/lib/editor/placement-catalog";
import type { EditorTool, Translate } from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { iconForTool } from "./tool-icons";
import { useArmedCatalogEntryId } from "./useRecentPlacements";
import { cn } from "@/lib/utils";

type BrowseMode = "type" | "collection";

/** The segmented Type / Collection switch shared by desktop and mobile. */
export function CatalogModeSwitch({
  mode,
  onModeChange,
  className,
}: {
  mode: BrowseMode;
  onModeChange: (mode: BrowseMode) => void;
  className?: string;
}) {
  const t = useTranslations("editor.catalog");
  return (
    <div
      role="tablist"
      aria-label={t("browseBy")}
      className={cn("bg-muted flex w-full rounded-[10px] p-0.75", className)}
    >
      {(["type", "collection"] as const).map((value) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={mode === value}
          onClick={() => onModeChange(value)}
          className={cn(
            "h-7 flex-1 cursor-pointer rounded-lg px-3 text-[12.5px] font-medium transition-colors",
            mode === value
              ? "bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.1)]"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {t(value)}
        </button>
      ))}
    </div>
  );
}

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
        "focus-visible:ring-ring flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.75 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
        armed ? "bg-brand-primary/8" : "hover:bg-muted focus-visible:bg-muted"
      )}
    >
      <span
        className={cn(
          "grid size-7.5 shrink-0 place-items-center rounded-[9px] border",
          armed
            ? "bg-brand-primary/14 text-brand-primary border-transparent"
            : "border-border text-foreground"
        )}
      >
        {iconForTool(item.toolId, "size-4")}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-[13.5px] font-medium">
          {item.shortName}
        </strong>
        {showCollection && (
          <span className="text-muted-foreground mt-px block truncate text-xs">
            {item.collection}
          </span>
        )}
      </span>
      <span className="text-muted-foreground shrink-0 text-right text-xs tabular-nums">
        {item.dimensionsLabel}
      </span>
      {armed && (
        <span className="bg-brand-primary dark:text-background grid size-5 shrink-0 place-items-center rounded-full text-white">
          <Check className="size-3" />
        </span>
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
  const [mode, setMode] = useState<BrowseMode>("type");
  const [typeGroup, setTypeGroup] = useState<CatalogTypeGroupId | "">("");
  const [collection, setCollection] = useState("");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const allEntries = getCatalogBrowserEntries(shapes);
  const collections = getCatalogCollections(allEntries);
  const activeCollection = collection || collections[0]?.id || "";
  const typeCounts = groupCatalogEntriesByType(allEntries);
  const results = getCatalogBrowserEntries(shapes, {
    query,
    ...(mode === "type"
      ? { typeGroup: typeGroup || undefined }
      : { collection: activeCollection }),
  });

  const focusRow = (index: number) => {
    const rows =
      resultsRef.current?.querySelectorAll<HTMLButtonElement>(
        "[data-catalog-row]"
      ) ?? [];
    rows[index]?.focus();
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
            ? results.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + results.length) %
              results.length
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
    icon?: React.ReactNode
  ) => (
    <button
      key={key}
      type="button"
      aria-current={current ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors",
        current
          ? "bg-primary/8 text-foreground font-medium"
          : "text-muted-foreground hover:text-foreground hover:bg-muted"
      )}
    >
      {icon && (
        <span
          className={cn(
            "grid",
            current ? "text-brand-primary" : "text-muted-foreground"
          )}
        >
          {icon}
        </span>
      )}
      <span className="flex-1 text-left">{label}</span>
      <span className="text-muted-foreground text-[11.5px] tabular-nums opacity-80">
        {count}
      </span>
    </button>
  );

  // Results are already in type order, so grouped rows keep the same index.
  const renderRows = (items: CatalogBrowserEntry[], showCollection: boolean) =>
    items.map((item) => {
      const index = results.indexOf(item);
      return (
        <CatalogRow
          key={item.entry.id}
          item={item}
          armed={armedId === item.entry.id}
          showCollection={showCollection}
          onPick={() => pick(item)}
          onKeyDown={rowKeyDown(index)}
        />
      );
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay className="bg-slate-950/10 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="border-border/50 bg-card/97 fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-4xl border p-0 shadow-[0_24px_80px_rgba(15,23,42,0.10)] backdrop-blur"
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
          <div className="border-border/30 grid min-h-104 flex-1 grid-cols-[16rem_minmax(0,1fr)] border-t">
            <div className="border-border/30 flex min-h-0 flex-col gap-4 overflow-y-auto border-r px-4 py-6">
              <CatalogModeSwitch mode={mode} onModeChange={setMode} />
              {mode === "type" ? (
                <nav className="space-y-0.5" aria-label={t("types")}>
                  {navButton(
                    "all",
                    t("all"),
                    allEntries.length,
                    !typeGroup,
                    () => setTypeGroup("")
                  )}
                  {typeCounts.map(({ id, entries }) =>
                    navButton(
                      id,
                      t(`groups.${id}`),
                      entries.length,
                      typeGroup === id,
                      () => setTypeGroup(id),
                      typeGroupIcon(id, "size-4")
                    )
                  )}
                </nav>
              ) : (
                <nav className="space-y-0.5" aria-label={t("collections")}>
                  {collections.map(({ id, count }) =>
                    navButton(id, id, count, activeCollection === id, () =>
                      setCollection(id)
                    )
                  )}
                </nav>
              )}
            </div>
            <div
              ref={resultsRef}
              className="max-h-[58vh] min-h-0 overflow-y-auto px-5 pt-4 pb-5"
            >
              {mode === "collection" && (
                <p className="mx-1 mb-1.5 flex items-baseline gap-2 text-sm font-semibold">
                  {activeCollection}
                  <span className="text-muted-foreground text-xs font-normal">
                    {results.length}
                  </span>
                </p>
              )}
              {!results.length ? (
                <p className="text-muted-foreground px-2.5 py-8 text-sm">
                  {t("empty")}
                </p>
              ) : mode === "type" ? (
                <div className="flex flex-col gap-0.5">
                  {renderRows(results, true)}
                </div>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {groupCatalogEntriesByType(results).map(
                    ({ id, entries }, index) => (
                      <div key={id} className="flex flex-col gap-0.5">
                        <p
                          className={cn(
                            "text-muted-foreground mx-2.5 mb-1 text-xs font-medium",
                            index === 0 ? "mt-1" : "mt-4"
                          )}
                        >
                          {t(`groups.${id}`)}
                        </p>
                        {renderRows(entries, false)}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="shrink-0 pb-2" />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
