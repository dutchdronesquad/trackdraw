import { EnvironmentPicker } from "@/components/canvas/preview3d/presentation-control";
import { formatMeasurementInputValue } from "@/lib/track/units";
import { useMemo, useState } from "react";
import { Eye, EyeOff, MapPinned, Trash2 } from "lucide-react";
import { InspectorActionButton } from "@/components/inspector/InspectorActionButton";
import ElevationChart from "@/components/inspector/ElevationChart";
import { InventorySection } from "@/components/inspector/sections/InventorySection";
import { MeasurementUnitToggle } from "@/components/MeasurementUnitToggle";
import { MapReferenceDialog } from "@/components/map-reference/MapReferenceDialog";
import { Input } from "@/components/ui/input";

import { MIN_GRID_STEP_METERS } from "@/lib/canvas/snap";
import type { Translate } from "@/lib/track/items/registry";
import { getObstacleNumberingReport } from "@/lib/track/obstacleNumbering";
import type { FieldSpec, MapReference, Shape, TrackDesign } from "@/lib/types";
import {
  MeasurementNum,
  Num,
  Row,
  Section,
  useInspectorInputBatch,
} from "@/components/inspector/shared";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  InspectorFooterDesktop,
  InspectorFooterMobile,
  InspectorScrollBody,
  useIsDesktopInspector,
} from "./layout";
import {
  getListableTrackItems,
  type DesignMetaPatch,
  ItemOverviewList,
  type ItemFilters,
} from "./list-panel";
import { useTranslations } from "use-intl";

function MapReferenceSection({
  design,
  setMapReference,
  clearMapReference,
  setMapReferenceVisibility,
  setMapReferenceOpacity,
  setMapReferenceRotation,
}: {
  design: TrackDesign;
  setMapReference: (reference: MapReference) => void;
  clearMapReference: () => void;
  setMapReferenceVisibility: (visible: boolean) => void;
  setMapReferenceOpacity: (opacity: number) => void;
  setMapReferenceRotation: (rotationDeg: number) => void;
}) {
  const t = useTranslations("inspector");
  const tCommon = useTranslations("common");
  const [dialogOpen, setDialogOpen] = useState(false);
  const reference = design.mapReference ?? null;
  return (
    <Section title={t("layout.mapReference.title")}>
      <div className="space-y-3">
        {reference ? (
          <>
            <Row label={t("layout.mapReference.fields.opacity")}>
              <div className="flex min-w-0 items-center gap-2">
                <input
                  type="range"
                  aria-label={t("layout.mapReference.fields.opacity")}
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={reference.opacity}
                  onChange={(event) =>
                    setMapReferenceOpacity(Number(event.target.value))
                  }
                  className="h-3 min-w-0 flex-1 accent-neutral-800 lg:h-2 dark:accent-neutral-200"
                />
                <span className="text-muted-foreground/70 w-9 text-right text-[12px] font-medium tabular-nums">
                  {Math.round(reference.opacity * 100)}%
                </span>
              </div>
            </Row>
            <Row label={t("layout.mapReference.fields.rotation")}>
              <Num
                value={reference.rotationDeg}
                onChange={setMapReferenceRotation}
                step={1}
                min={0}
              />
            </Row>
          </>
        ) : null}

        <div
          className={
            reference
              ? "grid grid-cols-3 gap-2 lg:gap-1.5"
              : "grid gap-2 lg:gap-1.5"
          }
        >
          <InspectorActionButton
            type="button"
            title={
              reference
                ? t("layout.mapReference.actions.editTitle")
                : t("layout.mapReference.actions.addTitle")
            }
            aria-label={
              reference
                ? t("layout.mapReference.actions.editTitle")
                : t("layout.mapReference.actions.addTitle")
            }
            className="h-11"
            onClick={() => setDialogOpen(true)}
          >
            <MapPinned />
            <span className="truncate">
              {reference
                ? t("layout.mapReference.actions.edit")
                : t("layout.mapReference.actions.add")}
            </span>
          </InspectorActionButton>
          {reference ? (
            <>
              <InspectorActionButton
                type="button"
                title={
                  reference.visible === false
                    ? t("layout.mapReference.actions.showTitle")
                    : t("layout.mapReference.actions.hideTitle")
                }
                aria-label={
                  reference.visible === false
                    ? t("layout.mapReference.actions.showTitle")
                    : t("layout.mapReference.actions.hideTitle")
                }
                className="h-11"
                onClick={() =>
                  setMapReferenceVisibility(reference.visible === false)
                }
              >
                {reference.visible === false ? <Eye /> : <EyeOff />}
                <span className="truncate">
                  {reference.visible === false
                    ? t("layout.mapReference.actions.show")
                    : tCommon("actions.hide")}
                </span>
              </InspectorActionButton>
              <InspectorActionButton
                type="button"
                title={t("layout.mapReference.actions.removeTitle")}
                aria-label={t("layout.mapReference.actions.removeTitle")}
                danger
                className="h-11"
                onClick={clearMapReference}
              >
                <Trash2 />
                <span className="truncate">{tCommon("actions.remove")}</span>
              </InspectorActionButton>
            </>
          ) : null}
        </div>
        {dialogOpen ? (
          <MapReferenceDialog
            field={design.field}
            initialReference={reference}
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onConfirm={setMapReference}
          />
        ) : null}
      </div>
    </Section>
  );
}

export interface ProjectLayoutInspectorViewProps {
  generateAction?: React.ReactNode;
  design: TrackDesign;
  shapes: Shape[];
  panel?: "project" | "layout";
  setSelection: (ids: string[]) => void;
  updateField: (patch: Partial<FieldSpec>) => void;
  updateDesignMeta: (patch: DesignMetaPatch) => void;
  setMapReference: (reference: MapReference) => void;
  clearMapReference: () => void;
  setMapReferenceVisibility: (visible: boolean) => void;
  setMapReferenceOpacity: (opacity: number) => void;
  setMapReferenceRotation: (rotationDeg: number) => void;
  removeShapes: (ids: string[]) => void;
  setHoveredShapeId: (shapeId: string | null) => void;
  filters?: ItemFilters;
  onFiltersChange?: (value: ItemFilters) => void;
  reorderShapes: (fromId: string, beforeId: string | null) => void;
  mobileInline?: boolean;
}

export function ProjectLayoutInspectorView({
  generateAction,
  design,
  shapes,
  panel = "project",
  setSelection,
  updateField,
  updateDesignMeta,
  setMapReference,
  clearMapReference,
  setMapReferenceVisibility,
  setMapReferenceOpacity,
  setMapReferenceRotation,
  removeShapes,
  setHoveredShapeId,
  filters,
  onFiltersChange,
  reorderShapes,
  mobileInline = false,
}: ProjectLayoutInspectorViewProps) {
  const t = useTranslations("inspector");
  const tCommon = useTranslations("common");
  const tShapes = useTranslations("shapes") as unknown as Translate;
  const { startBatch, finishBatch } = useInspectorInputBatch();
  const { unitSystem } = useMeasurementUnitSystem();
  const fieldUnitLabel = unitSystem === "imperial" ? "ft" : "m";
  const isDesktop = useIsDesktopInspector();
  const obstacleNumberingReport = useMemo(
    () => (panel === "layout" ? getObstacleNumberingReport(design) : undefined),
    [design, panel]
  );
  const trackItemShapes = useMemo(
    () => (panel === "layout" ? getListableTrackItems(shapes) : []),
    [shapes, panel]
  );

  const inventoryContent = (
    <InventorySection
      design={design}
      tShapes={tShapes}
      updateInventory={(inventory) => updateDesignMeta({ inventory })}
    />
  );

  const projectContent = (
    <>
      <div>
        <p className="text-muted-foreground/70 mb-1.5 text-[13px] font-medium tracking-[0.08em] uppercase">
          {tCommon("labels.title")}
        </p>
        <Input
          aria-label={tCommon("labels.title")}
          value={design.title}
          onFocus={startBatch}
          onBlur={finishBatch}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          onChange={(event) => updateDesignMeta({ title: event.target.value })}
          placeholder={t("layout.project.titlePlaceholder")}
          className="bg-muted/40 border-border/40 focus-visible:border-border/80 focus-visible:ring-ring/20 h-11 rounded-lg px-3 text-base shadow-none focus-visible:ring-1 lg:h-9 lg:rounded-md lg:px-2.5 lg:text-sm"
        />
      </div>
      <Section title={t("layout.sections.field")}>
        {mobileInline && (
          <Row label={t("layout.field.unitsLabel")}>
            <MeasurementUnitToggle />
          </Row>
        )}
        <EnvironmentPicker project preview={false} />
        <Row label={t("dimensions.widthLabel", { unit: fieldUnitLabel })}>
          {design.location ? (
            <span className="text-xs tabular-nums">
              {formatMeasurementInputValue(design.field.width!, unitSystem)}
            </span>
          ) : (
            <MeasurementNum
              valueMeters={design.field.width}
              unitSystem={unitSystem}
              onChange={(value) => {
                if (value > 0 && Number.isFinite(value))
                  updateField({ width: value });
              }}
            />
          )}
        </Row>
        <Row label={t("layout.field.length", { unit: fieldUnitLabel })}>
          {design.location ? (
            <span className="text-xs tabular-nums">
              {formatMeasurementInputValue(design.field.height!, unitSystem)}
            </span>
          ) : (
            <MeasurementNum
              valueMeters={design.field.height}
              unitSystem={unitSystem}
              onChange={(value) => {
                if (value > 0 && Number.isFinite(value))
                  updateField({ height: value });
              }}
            />
          )}
        </Row>
        <Row label={t("dimensions.gridLabel", { unit: fieldUnitLabel })}>
          <MeasurementNum
            valueMeters={design.field.gridStep}
            unitSystem={unitSystem}
            onChange={(value) => updateField({ gridStep: value })}
            minMeters={MIN_GRID_STEP_METERS}
          />
        </Row>
        <Row label={t("layout.field.ceiling", { unit: fieldUnitLabel })}>
          {design.location ? (
            <span className="text-xs tabular-nums">
              {formatMeasurementInputValue(
                design.field.ceilingHeight!,
                unitSystem
              )}
            </span>
          ) : (
            <MeasurementNum
              unitSystem={unitSystem}

              valueMeters={design.field.ceilingHeight}
              placeholder={t("layout.field.unlimited")}
              onClear={() => updateField({ ceilingHeight: undefined })}
              onChange={(ceilingHeight) => {
                if (ceilingHeight > 0 && Number.isFinite(ceilingHeight))
                  updateField({ ceilingHeight });
              }}
            />
          )}
        </Row>
      </Section>
      <Section title={t("layout.sections.advanced")} defaultOpen={false}>
        <Row label={t("layout.field.renderScaleLabel")}>
          <div
            className="flex min-w-0 items-center gap-2"
            title={t("layout.field.renderScaleTooltip")}
          >
            <div className="min-w-0 flex-1">
              <Num
                value={design.field.ppm}
                onChange={(value) => updateField({ ppm: value })}
                step={5}
                min={5}
              />
            </div>
            <span
              className="text-muted-foreground/65 shrink-0 text-[12px] font-medium tracking-[0.08em] uppercase"
              aria-label={t("layout.field.pxPerMeterAriaLabel")}
            >
              px/m
            </span>
          </div>
        </Row>
      </Section>
      <MapReferenceSection
        design={design}
        setMapReference={setMapReference}
        clearMapReference={clearMapReference}
        setMapReferenceVisibility={setMapReferenceVisibility}
        setMapReferenceOpacity={setMapReferenceOpacity}
        setMapReferenceRotation={setMapReferenceRotation}
      />
      {inventoryContent}
    </>
  );

  const layoutContent = panel === "layout" && (
    <>
      <div className="space-y-4">
        {generateAction}
        {trackItemShapes.length > 0 ? (
          <ItemOverviewList
            filters={filters}
            onFiltersChange={onFiltersChange}
            design={design}
            shapes={shapes}
            setSelection={setSelection}
            removeShapes={removeShapes}
            setHoveredShapeId={setHoveredShapeId}
            obstacleNumberingReport={obstacleNumberingReport}
            reorderShapes={reorderShapes}
          />
        ) : (
          <div className="border-border/40 rounded-lg border border-dashed px-3 py-4 text-center">
            <p className="text-foreground/75 text-[13px] font-medium">
              {t("layout.overview.emptyTitle")}
            </p>
            <p className="text-muted-foreground/70 mt-1 text-[13px] leading-relaxed">
              {t("layout.overview.emptyDescription")}
            </p>
          </div>
        )}
      </div>
    </>
  );

  if (isDesktop) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <InspectorScrollBody>
          <div className="space-y-4 px-3 py-3">
            {panel === "project" ? projectContent : layoutContent}
          </div>
        </InspectorScrollBody>
        {panel === "layout" ? (
          <InspectorFooterDesktop>
            <ElevationChart className="lg:mx-0 lg:border-t-0 lg:px-3" />
          </InspectorFooterDesktop>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <InspectorScrollBody mobileInline={mobileInline}>
        <div className="space-y-5 px-4 py-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
          {panel === "project" ? projectContent : layoutContent}
          {panel === "layout" ? (
            <InspectorFooterMobile>
              <ElevationChart />
            </InspectorFooterMobile>
          ) : null}
        </div>
      </InspectorScrollBody>
    </div>
  );
}
