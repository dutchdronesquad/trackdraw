import { useState } from "react";
import { useTranslations } from "use-intl";
import { MeasurementNum, Row, Section } from "@/components/inspector/shared";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import type { MeasurementUnitSystem } from "@/lib/track/units";
import type { PolylineShape, Shape } from "@/lib/types";

export function PolylineSection({
  shape,
  unitSystem,
  unitLabel,
  updateShape,
  defaultOpen,
  reversePolylinePoints,
}: {
  shape: PolylineShape;
  unitSystem: MeasurementUnitSystem;
  unitLabel: string;
  updateShape: (id: string, patch: Partial<Shape>) => void;
  defaultOpen: boolean;
  reversePolylinePoints: (id: string) => void;
}) {
  const t = useTranslations("inspector");
  const [directionReversedByShape, setDirectionReversedByShape] = useState<
    Record<string, boolean>
  >({});
  const directionReversed = Boolean(directionReversedByShape[shape.id]);

  return (
    <Section title={t("polyline.appearance")} defaultOpen={defaultOpen}>
      <Row label={t("polyline.width", { unit: unitLabel })}>
        <MeasurementNum
          valueMeters={shape.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH}
          unitSystem={unitSystem}
          onChange={(value) => updateShape(shape.id, { strokeWidth: value })}
          minMeters={0.05}
        />
      </Row>
      <Row label={t("polyline.flowLabel")}>
        <label className="flex h-full cursor-pointer items-center gap-2">
          <Switch
            checked={Boolean(shape.showArrows)}
            onCheckedChange={(checked) =>
              updateShape(shape.id, { showArrows: checked })
            }
          />
          <span className="text-muted-foreground text-[13px]">
            {shape.showArrows ? t("polyline.visible") : t("polyline.hidden")}
          </span>
        </label>
      </Row>
      {shape.showArrows && (
        <Row label={t("polyline.directionLabel")}>
          <div className="flex h-full items-center gap-2">
            <Switch
              checked={directionReversed}
              onCheckedChange={(checked) => {
                reversePolylinePoints(shape.id);
                setDirectionReversedByShape((current) => ({
                  ...current,
                  [shape.id]: checked,
                }));
              }}
            />
            <span className="text-muted-foreground text-[13px]">
              {directionReversed
                ? t("polyline.reversed")
                : t("polyline.default")}
            </span>
          </div>
        </Row>
      )}
      {shape.showArrows && (
        <Row label={t("polyline.spacing", { unit: unitLabel })}>
          <MeasurementNum
            valueMeters={shape.arrowSpacing ?? 15}
            unitSystem={unitSystem}
            onChange={(value) =>
              updateShape(shape.id, {
                arrowSpacing: Math.max(1, Math.round(value * 2) / 2),
              })
            }
            minMeters={1}
          />
        </Row>
      )}
    </Section>
  );
}
