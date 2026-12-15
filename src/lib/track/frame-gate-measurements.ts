import { normalizeFrameGateDimensions } from "@trackdraw/schema/geometry/frame-gate";
import { formatMeasurement, type MeasurementUnitSystem } from "./units";
import type { GateShape } from "@/lib/types";
import type { Translate } from "./items/registry";

/** Inspector and setup documentation use clear dimensions, never outside size. */
export function formatFrameGateMeasurements(
  shape: GateShape,
  units: MeasurementUnitSystem,
  t: Translate
) {
  const { width, height, thick, elevation } =
    normalizeFrameGateDimensions(shape);
  const format = (value: number) =>
    formatMeasurement(value, units, { precision: 3 });
  const profile = shape.frameProfile ?? "rectangle";
  const opening = t(`frameGate.dimensions.${profile}`, {
    size: format(width),
    width: format(width),
    height: format(height),
  });
  return t("frameGate.dimensions.details", {
    opening,
    thickness: format(thick),
    elevation: format(elevation),
  });
}
