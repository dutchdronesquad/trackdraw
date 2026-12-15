import { useRef, useState, type RefObject } from "react";
import { useTranslations } from "use-intl";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import {
  getToolLabel,
  type EditorTool,
  type Translate,
} from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { iconForTool } from "./tool-icons";
import { cn } from "@/lib/utils";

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
  const shapes = useTranslations("shapes") as unknown as Translate;
  const [mode, setMode] = useState("type");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const entries = getCatalogBrowserEntries(shapes);
  const categories = [
    ...new Set(
      entries.map((item) => (mode === "type" ? item.toolId : item.collection))
    ),
  ];
  const results = getCatalogBrowserEntries(shapes, { query }).filter(
    (item) =>
      !category ||
      (mode === "type" ? item.toolId : item.collection) === category
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[min(42rem,calc(100dvh-2rem))] w-[calc(100%-1rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0"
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
          if (event.key === "ArrowDown" && event.target === searchRef.current) {
            event.preventDefault();
            resultsRef.current
              ?.querySelector<HTMLButtonElement>("button")
              ?.focus();
          }
        }}
      >
        <DialogHeader className="border-border border-b px-5 pt-5 pb-4 text-left">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
          <div className="relative mt-3">
            <Search className="text-muted-foreground absolute top-3 left-3 size-4" />
            <Input
              ref={searchRef}
              aria-label={t("search")}
              placeholder={t("search")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>
        </DialogHeader>
        <div className="flex min-h-0 flex-col sm:flex-row">
          <nav
            aria-label={t("navigation")}
            className="border-border shrink-0 border-b p-3 sm:w-44 sm:overflow-y-auto sm:border-r sm:border-b-0"
          >
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value);
                setCategory("");
              }}
            >
              <TabsList className="w-full">
                <TabsTrigger value="type" className="flex-1">
                  {t("type")}
                </TabsTrigger>
                <TabsTrigger value="collection" className="flex-1">
                  {t("collection")}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div
              className="mt-2 flex gap-1 overflow-x-auto sm:flex-col"
              role="group"
              aria-label={mode === "type" ? t("type") : t("collection")}
            >
              {["", ...categories].map((value) => (
                <Button
                  key={value}
                  variant="ghost"
                  aria-pressed={category === value}
                  onClick={() => setCategory(value)}
                  className={cn(
                    "shrink-0 justify-start text-xs",
                    category === value && "bg-muted text-foreground"
                  )}
                >
                  {!value
                    ? t("all")
                    : mode === "type"
                      ? getToolLabel(value as EditorTool, shapes)
                      : value}
                </Button>
              ))}
            </div>
          </nav>
          <div
            ref={resultsRef}
            className="min-h-0 flex-1 overflow-y-auto p-2"
            role="group"
            aria-label={t("results")}
          >
            <p
              role="status"
              className="text-muted-foreground px-3 py-2 text-xs"
            >
              {t("count", { count: results.length })}
            </p>
            {!results.length && (
              <p className="text-muted-foreground px-3 py-8 text-sm">
                {t("empty")}
              </p>
            )}
            {results.map(
              ({ entry, toolId, name, collection, dimensionsLabel }, index) => (
                <button
                  key={entry.id}
                  type="button"
                  className="hover:bg-muted focus-visible:bg-muted focus-visible:ring-ring flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-3 text-left focus-visible:ring-2 focus-visible:outline-none"
                  onKeyDown={(event) => {
                    const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
                    if (!keys.includes(event.key)) return;
                    event.preventDefault();
                    const next =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? results.length - 1
                          : (index +
                              (event.key === "ArrowDown" ? 1 : -1) +
                              results.length) %
                            results.length;
                    resultsRef.current
                      ?.querySelectorAll<HTMLButtonElement>("button")
                      [next]?.focus();
                  }}
                  onClick={() => {
                    onSelect(toolId, entry.id);
                    onOpenChange(false);
                  }}
                >
                  <span className="text-muted-foreground flex size-9 shrink-0 items-center justify-center">
                    {iconForTool(toolId, "size-5")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{name}</span>
                    <span className="text-muted-foreground block text-xs">
                      {collection}
                    </span>
                  </span>
                  <span className="text-muted-foreground max-w-24 shrink-0 text-right text-xs sm:max-w-36">
                    {dimensionsLabel}
                  </span>
                </button>
              )
            )}
          </div>
        </div>
        <p className="text-muted-foreground border-border border-t px-5 py-3 text-xs">
          {t("hint")}
        </p>
      </DialogContent>
    </Dialog>
  );
}
