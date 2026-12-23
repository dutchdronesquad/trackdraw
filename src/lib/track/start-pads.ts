import { Vector3 } from "three";
import type { StartFinishShape } from "../types";

export const padPitch = Math.PI / 10;

export function startPads(shape: StartFinishShape) {
  const spacing = (shape.width ?? 3) / 4;
  const width = spacing * 0.78;
  const angle = (shape.rotation * Math.PI) / 180;
  const axis = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const depth = width * 1.35;
  const forward = new Vector3(Math.sin(angle), 0, -Math.cos(angle));
  const normal = forward
    .clone()
    .multiplyScalar(Math.sin(padPitch))
    .setY(Math.cos(padPitch));
  const heading = forward
    .clone()
    .multiplyScalar(Math.cos(padPitch))
    .setY(-Math.sin(padPitch));
  const center = new Vector3(
    shape.x,
    0.065 + depth * 0.5 * Math.sin(padPitch),
    shape.y
  );
  const slots = Array.from({ length: 4 }, (_, i) =>
    center.clone().addScaledVector(axis, (i - 1.5) * spacing)
  );
  return { slots, axis, center, width, depth, angle, normal, heading, spacing };
}
