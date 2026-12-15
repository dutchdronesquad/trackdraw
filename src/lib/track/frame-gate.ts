import {
  getFrameGateLayout,
  normalizeFrameGateDimensions,
} from "@trackdraw/schema/geometry/frame-gate";
import type { Translate } from "@/lib/track/items/registry";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { GateFrameProfile, GateShape } from "@/lib/types";

export const FRAME_GATE_MIN_SIZE = 0.1;

/**
 * Size label for a closed frame: the clear opening, which is the diameter of a
 * hoop and the flat-to-flat size of a hexagon. Used by the 2D tag and the
 * Race Pack so both name the same dimension.
 */
export function getFrameGateSizeLabel(
  shape: GateShape,
  unitSystem: MeasurementUnitSystem,
  tShapes: Translate
): { profile: GateFrameProfile; text: string } | null {
  if (!shape.frameProfile) return null;
  const { width, height } = normalizeFrameGateDimensions(shape);
  const format = (meters: number) =>
    formatMeasurement(meters, unitSystem, { precision: 2 });

  if (shape.frameProfile === "hoop") {
    return {
      profile: "hoop",
      text: tShapes("frameGate.sizeHoop", { size: format(width) }),
    };
  }
  if (shape.frameProfile === "hexagon") {
    return {
      profile: "hexagon",
      text: tShapes("frameGate.sizeHexagon", { size: format(width) }),
    };
  }
  return {
    profile: "rectangle",
    text: tShapes("frameGate.sizeRectangle", {
      width: format(width),
      height: format(height),
    }),
  };
}

/**
 * Build dimensions for the setup crew: how high the opening sits above the
 * floor and the outside size of the frame. A hexagon also gets its
 * point-to-point width, since crews measure both across flats and across
 * points.
 */
export function getFrameGateBuildDetail(
  shape: GateShape,
  unitSystem: MeasurementUnitSystem,
  tShapes: Translate
): string | null {
  if (!shape.frameProfile) return null;
  const layout = getFrameGateLayout(shape);
  const format = (meters: number) =>
    formatMeasurement(meters, unitSystem, { precision: 2 });
  const values = {
    elevation: format(layout.elevation),
    outerWidth: format(layout.outerWidth),
    outerHeight: format(layout.outerHeight),
  };

  if (shape.frameProfile === "hexagon") {
    return tShapes("frameGate.buildDetailHexagon", {
      ...values,
      pointToPoint: format(layout.clearWidth),
    });
  }
  return tShapes("frameGate.buildDetail", values);
}

/**
 * Dimension patch when the inspector switches profile. A hoop and a hexagon
 * have one size, so a rectangle keeps its width and takes it as its height.
 */
export function getFrameProfilePatch(
  shape: GateShape,
  frameProfile: GateFrameProfile
): Partial<GateShape> {
  const { width, thick, elevation } = normalizeFrameGateDimensions(shape);
  return {
    frameProfile,
    width,
    height: frameProfile === "rectangle" ? (shape.height ?? width) : width,
    thick,
    elevation,
  };
}
