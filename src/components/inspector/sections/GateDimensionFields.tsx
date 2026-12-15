import { normalizeFrameGateDimensions } from "@trackdraw/schema/geometry/frame-gate";
import { MeasurementNum, Row } from "@/components/inspector/shared";
import { RACEGOW_GATE_SIZE_METERS } from "@/lib/track/elements/catalog";
import { getGateVisualSpec } from "@/lib/track/elements/visual";
import type { MeasurementUnitSystem } from "@/lib/track/units";
import type { GateShape, Shape } from "@/lib/types";
import { useTranslations } from "use-intl";

export function GateDimensionFields({
  shape,
  unitSystem,
  unitLabel,
  updateShape,
  hasFixedCatalogDimensions,
}: {
  shape: GateShape;
  unitSystem: MeasurementUnitSystem;
  unitLabel: string;
  updateShape: (id: string, patch: Partial<Shape>) => void;
  hasFixedCatalogDimensions: boolean;
}) {
  const t = useTranslations("inspector");
  if (hasFixedCatalogDimensions) return null;
  if (shape.frameProfile) {
    const dimensions = normalizeFrameGateDimensions(shape);
    const label =
      shape.frameProfile === "hoop"
        ? "diameter"
        : shape.frameProfile === "hexagon"
          ? "flatToFlat"
          : "clearWidth";
    return (
      <>
        <Row label={t(`frameGate.${label}`, { unit: unitLabel })}>
          <MeasurementNum
            valueMeters={dimensions.width}
            unitSystem={unitSystem}
            minMeters={0.1}
            onChange={(width) => updateShape(shape.id, { width })}
          />
        </Row>
        {shape.frameProfile === "rectangle" && (
          <Row label={t("frameGate.clearHeight", { unit: unitLabel })}>
            <MeasurementNum
              valueMeters={dimensions.height}
              unitSystem={unitSystem}
              minMeters={0.1}
              onChange={(height) => updateShape(shape.id, { height })}
            />
          </Row>
        )}
        <Row label={t("dimensions.thicknessLabel", { unit: unitLabel })}>
          <MeasurementNum
            valueMeters={dimensions.thick}
            unitSystem={unitSystem}
            minMeters={0.005}
            onChange={(thick) => updateShape(shape.id, { thick })}
          />
        </Row>
        <Row label={t("frameGate.elevation", { unit: unitLabel })}>
          <MeasurementNum
            valueMeters={dimensions.elevation}
            unitSystem={unitSystem}
            minMeters={dimensions.thick}
            onChange={(elevation) => updateShape(shape.id, { elevation })}
          />
        </Row>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("frameGate.measurementHint")}
        </p>
      </>
    );
  }
  // PVC set gates keep the catalog pipe diameter and the RaceGOW 24 in minimum.
  const isPvcSet = getGateVisualSpec(shape).variant === "pvc-set";
  const minSizeMeters = isPvcSet ? RACEGOW_GATE_SIZE_METERS : 0.5;
  return (
    <>
      <Row label={t("dimensions.widthLabel", { unit: unitLabel })}>
        <MeasurementNum
          valueMeters={shape.width}
          unitSystem={unitSystem}
          onChange={(value) => updateShape(shape.id, { width: value })}
          minMeters={minSizeMeters}
        />
      </Row>
      <Row label={t("dimensions.heightLabel", { unit: unitLabel })}>
        <MeasurementNum
          valueMeters={shape.height}
          unitSystem={unitSystem}
          onChange={(value) => updateShape(shape.id, { height: value })}
          minMeters={minSizeMeters}
        />
      </Row>
      {isPvcSet ? null : (
        <Row label={t("dimensions.thicknessLabel", { unit: unitLabel })}>
          <MeasurementNum
            valueMeters={shape.thick ?? 0.2}
            unitSystem={unitSystem}
            onChange={(value) => updateShape(shape.id, { thick: value })}
            minMeters={0.05}
          />
        </Row>
      )}
    </>
  );
}
