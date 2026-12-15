import {
  normalizeTunnelDimensions,
  TUNNEL_MIN_SIZE,
} from "@trackdraw/schema/geometry/tunnel";
import type { Translate } from "@/lib/track/items/registry";
import {
  formatMeasurement,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { TunnelProfile, TunnelShape } from "@/lib/types";

export { TUNNEL_MIN_SIZE };

/**
 * Size label for a tunnel: the clear opening in the profile's own terms (the
 * diameter of a round tunnel, the flat-to-flat size of a hexagon) followed by
 * the travel length. Shared by the 2D tag and the Race Pack.
 */
export function getTunnelSizeLabel(
  shape: TunnelShape,
  unitSystem: MeasurementUnitSystem,
  tShapes: Translate
): { profile: TunnelProfile; text: string } {
  const { profile, width, height, length } = normalizeTunnelDimensions(shape);
  const format = (meters: number) =>
    formatMeasurement(meters, unitSystem, { precision: 2 });

  if (profile === "round") {
    return {
      profile,
      text: tShapes("tunnel.sizeRound", {
        size: format(width),
        length: format(length),
      }),
    };
  }
  if (profile === "hexagon") {
    return {
      profile,
      text: tShapes("tunnel.sizeHexagon", {
        size: format(width),
        length: format(length),
      }),
    };
  }
  return {
    profile,
    text: tShapes("tunnel.sizeRectangle", {
      width: format(width),
      height: format(height),
      length: format(length),
    }),
  };
}

/**
 * Dimension patch when the inspector switches profile. Round and hexagonal
 * tunnels have one opening size, so a rectangle keeps its width and takes it
 * as its height.
 */
export function getTunnelProfilePatch(
  shape: TunnelShape,
  profile: TunnelProfile
): Partial<TunnelShape> {
  const { width, length, thick } = normalizeTunnelDimensions(shape);
  return {
    profile,
    width,
    height: profile === "rectangle" ? (shape.height ?? width) : width,
    length,
    thick,
  };
}
