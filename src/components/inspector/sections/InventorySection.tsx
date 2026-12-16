import { useState } from "react";
import { ChevronRight, Minus, Plus } from "lucide-react";
import { useTranslations } from "use-intl";
import { CatalogTileIcon } from "@/components/editor/catalog-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Section, useInspectorInputBatch } from "@/components/inspector/shared";
import {
  getInventoryComparison,
  inventoryKinds,
  normalizeInventoryProfile,
} from "@/lib/planning/inventory";
import type { Translate } from "@/lib/track/items/registry";
import type { InventoryShapeKind, TrackDesign } from "@/lib/types";
import { cn } from "@/lib/utils";

type InventoryRow = ReturnType<typeof getInventoryComparison>[number];

function toStockCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function StockStepper({
  row,
  onChange,
}: {
  row: InventoryRow;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("inspector");
  const { startBatch, finishBatch } = useInspectorInputBatch();
  const [draft, setDraft] = useState<string | null>(null);

  const commitDraft = () => {
    if (draft === null) return;
    const parsed = Number.parseInt(draft, 10);
    if (Number.isFinite(parsed)) onChange(toStockCount(parsed));
    setDraft(null);
  };

  return (
    <div className="border-border/50 bg-background flex shrink-0 items-center overflow-hidden rounded-md border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("layout.inventory.decrease", { kind: row.label })}
        disabled={row.available <= 0}
        onClick={() => onChange(row.available - 1)}
        className="text-muted-foreground hover:bg-muted hover:text-foreground h-9 w-9 rounded-none shadow-none lg:h-7 lg:w-7 [&_svg]:size-3.5"
      >
        <Minus />
      </Button>
      <Input
        type="text"
        inputMode="numeric"
        aria-label={t("layout.inventory.stockLabel", { kind: row.label })}
        value={draft ?? String(row.available)}
        onFocus={startBatch}
        onBlur={() => {
          commitDraft();
          finishBatch();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(null);
            event.currentTarget.blur();
          }
        }}
        onChange={(event) =>
          setDraft(event.target.value.replace(/[^0-9]/g, ""))
        }
        className="border-border/50 h-9 w-10 rounded-none border-y-0 px-0 text-center font-mono text-[13px] shadow-none focus-visible:ring-0 lg:h-7 lg:w-9"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("layout.inventory.increase", { kind: row.label })}
        onClick={() => onChange(row.available + 1)}
        className="text-muted-foreground hover:bg-muted hover:text-foreground h-9 w-9 rounded-none shadow-none lg:h-7 lg:w-7 [&_svg]:size-3.5"
      >
        <Plus />
      </Button>
    </div>
  );
}

function InventoryItemRow({
  row,
  tracked,
  onChange,
}: {
  row: InventoryRow;
  tracked: boolean;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("inspector");
  const short = tracked && row.missing > 0;

  return (
    <div className="flex min-h-13 items-center gap-2.5 py-1 lg:min-h-11">
      <CatalogTileIcon icon={row.kind} className="size-6 lg:size-5.5" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-foreground truncate text-[15px] lg:text-[13px]">
          {row.label}
        </span>
        {row.required > 0 ? (
          <span
            className={cn(
              "truncate text-[12px]",
              short
                ? "font-medium text-amber-700 dark:text-amber-400"
                : "text-muted-foreground"
            )}
          >
            {short
              ? t("layout.inventory.inLayoutShort", {
                  count: row.required,
                  missing: row.missing,
                })
              : t("layout.inventory.inLayout", { count: row.required })}
          </span>
        ) : null}
      </div>
      <StockStepper row={row} onChange={onChange} />
    </div>
  );
}

export function InventorySection({
  design,
  tShapes,
  updateInventory,
}: {
  design: TrackDesign;
  tShapes: Translate;
  updateInventory: (inventory: TrackDesign["inventory"]) => void;
}) {
  const t = useTranslations("inspector");
  const [showOtherTypes, setShowOtherTypes] = useState(false);
  const inventory = normalizeInventoryProfile(design.inventory);
  const tracked = inventoryKinds.some((kind) => inventory[kind] > 0);
  const rows = getInventoryComparison(design, tShapes);
  const usedRows = rows.filter((row) => row.required > 0);
  const otherRows = rows.filter((row) => row.required === 0);
  const totalMissing = rows.reduce((sum, row) => sum + row.missing, 0);
  const otherRowsVisible = usedRows.length === 0 || showOtherTypes;

  const updateCount = (kind: InventoryShapeKind, value: number) => {
    updateInventory({ ...inventory, [kind]: toStockCount(value) });
  };

  const summary =
    tracked && usedRows.length > 0 ? (
      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-[12px] font-semibold tracking-normal normal-case",
          totalMissing > 0
            ? "bg-amber-500/12 text-amber-700 dark:bg-amber-500/14 dark:text-amber-400"
            : "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/14 dark:text-emerald-400"
        )}
      >
        {totalMissing > 0
          ? t("layout.inventory.summaryShort", { count: totalMissing })
          : t("layout.inventory.status.buildable")}
      </span>
    ) : null;

  const renderRow = (row: InventoryRow) => (
    <InventoryItemRow
      key={row.kind}
      row={row}
      tracked={tracked}
      onChange={(value) => updateCount(row.kind, value)}
    />
  );

  return (
    <Section title={t("layout.sections.inventory")} summary={summary}>
      {!tracked ? (
        <p className="text-muted-foreground/70 pb-1 text-[13px] leading-relaxed">
          {t("layout.inventory.description")}
        </p>
      ) : null}
      <div className="flex flex-col">
        {usedRows.map(renderRow)}
        {otherRowsVisible && usedRows.length > 0 && otherRows.length > 0 ? (
          <div className="border-border/30 mt-1 border-t pt-1" />
        ) : null}
        {otherRowsVisible ? otherRows.map(renderRow) : null}
      </div>
      {usedRows.length > 0 && otherRows.length > 0 ? (
        <button
          type="button"
          aria-expanded={showOtherTypes}
          onClick={() => setShowOtherTypes((open) => !open)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/40 mt-1 flex min-h-10 items-center gap-1.5 rounded-sm px-0.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:outline-hidden lg:min-h-8"
        >
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 transition-transform",
              showOtherTypes && "rotate-90"
            )}
          />
          {showOtherTypes
            ? t("layout.inventory.hideOtherTypes")
            : t("layout.inventory.showOtherTypes", {
                count: otherRows.length,
              })}
        </button>
      ) : null}
    </Section>
  );
}
