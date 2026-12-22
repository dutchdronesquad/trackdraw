export const ROTATION_SNAP_STEP_DEG = 15;

export function snapRotationDegrees(rotation: number, free = false) {
  const step = free ? 1 : ROTATION_SNAP_STEP_DEG;
  return Math.round(rotation / step) * step || 0;
}
