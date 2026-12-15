import { useState } from "react";
import { useTranslations } from "use-intl";
import { Check, ChevronDown, Search } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** How many collection chips fit beside the label before "+N more" takes over. */
export const VISIBLE_COLLECTION_CHIPS = 4;

export interface CatalogCollectionOption {
  id: string;
  count: number;
}

const chipClassName =
  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.75 text-[12.5px] transition-colors";

function chipState(active: boolean) {
  return active
    ? "border-brand-primary/45 bg-brand-primary/10 text-foreground font-medium"
    : "border-border bg-background text-foreground hover:bg-muted";
}

function CollectionChip({
  label,
  count,
  active,
  onClick,
  className,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(chipClassName, chipState(active), className)}
    >
      {label}
      <span className="text-muted-foreground text-[11.5px] tabular-nums opacity-70">
        {count}
      </span>
    </button>
  );
}

/**
 * Collection chips on one line. Collections that do not fit move into a
 * filterable popover, so the row keeps its height however many there are.
 */
export function CatalogCollectionFilter({
  collections,
  selected,
  onChange,
  variant = "desktop",
}: {
  collections: CatalogCollectionOption[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  variant?: "desktop" | "mobile";
}) {
  const t = useTranslations("editor.catalog");
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const toggle = (id: string) =>
    onChange(
      selected.includes(id)
        ? selected.filter((value) => value !== id)
        : [...selected, id]
    );
  const total = collections.reduce((sum, { count }) => sum + count, 0);
  const mobile = variant === "mobile";
  const visible = mobile
    ? collections
    : collections.slice(0, VISIBLE_COLLECTION_CHIPS);
  const hiddenCount = collections.length - VISIBLE_COLLECTION_CHIPS;
  const showMore = hiddenCount > 0;
  const terms = filter.trim().toLowerCase();

  const chips = (
    <>
      <CollectionChip
        label={t("allCollections")}
        count={total}
        active={!selected.length}
        onClick={() => onChange([])}
        className={mobile ? "h-8" : undefined}
      />
      {visible.map(({ id, count }) => (
        <CollectionChip
          key={id}
          label={id}
          count={count}
          active={selected.includes(id)}
          onClick={() => toggle(id)}
          className={mobile ? "h-8" : undefined}
        />
      ))}
    </>
  );

  const more = showMore && (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          chipClassName,
          "border-border bg-background text-foreground shrink-0",
          open && "border-brand-primary/45",
          mobile ? "h-8" : "ml-auto"
        )}
      >
        {mobile ? t("more") : t("moreCollections", { count: hiddenCount })}
        <ChevronDown className="text-muted-foreground size-3.5" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-75 overflow-hidden rounded-2xl p-0"
        onKeyDown={(event) => event.stopPropagation()}
      >
        <label className="border-border text-muted-foreground flex h-10 items-center gap-2 border-b px-3">
          <Search className="size-3.75 shrink-0" />
          <input
            aria-label={t("filterCollections")}
            placeholder={t("filterCollections")}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 border-0 bg-transparent text-[13px] outline-none"
          />
        </label>
        <div className="max-h-80 overflow-y-auto p-1.5">
          {collections
            .filter(({ id }) => id.toLowerCase().includes(terms))
            .map(({ id, count }) => {
              const checked = selected.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={checked}
                  onClick={() => toggle(id)}
                  className="text-foreground hover:bg-muted flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[9px] px-2 text-left text-[13px]"
                >
                  <span
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded-[5px] border-[1.5px]",
                      checked
                        ? "border-brand-primary bg-brand-primary dark:text-background text-white"
                        : "border-border"
                    )}
                  >
                    {checked && <Check className="size-2.75" />}
                  </span>
                  <span className="flex-1">{id}</span>
                  <span className="text-muted-foreground text-[11.5px] tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
        </div>
        <div className="border-border text-muted-foreground flex justify-between border-t px-3 py-2 text-xs">
          <span className="text-foreground font-medium">
            {t("selectedCount", { count: selected.length })}
          </span>
          <button
            type="button"
            className="hover:text-foreground cursor-pointer"
            onClick={() => onChange([])}
          >
            {t("clear")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );

  if (mobile) {
    return (
      <div className="-mr-4 mb-1.5 flex items-center gap-1.5 pt-0.5 pb-2">
        <div
          role="group"
          aria-label={t("collectionsLabel")}
          className="-ml-4 flex min-w-0 flex-1 [scrollbar-width:none] gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,#000_85%,transparent)] pl-4"
        >
          {chips}
        </div>
        {more ? <div className="mr-4">{more}</div> : <div className="w-2.5" />}
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label={t("collectionsLabel")}
      className="border-border/30 flex shrink-0 flex-nowrap items-center gap-1.5 overflow-hidden border-b px-5 pt-3.5 pb-3"
    >
      <span className="text-muted-foreground mr-1 shrink-0 text-xs">
        {t("collectionFilter")}
      </span>
      {chips}
      {more}
    </div>
  );
}
