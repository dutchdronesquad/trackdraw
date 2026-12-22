import type { GymShape } from "@/lib/types";

export const gymDefaults = {
  gymbench: { length: 3, depth: 0.26, height: 0.32, color: "#e6b56f" },
  vaultingbox: { length: 1.47, depth: 0.74, height: 1.1, color: "#ae582d" },
} as const;

export function gymColor(shape: Pick<GymShape, "kind" | "color">) {
  return shape.color ?? gymDefaults[shape.kind].color;
}
