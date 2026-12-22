import type { GymShape } from "@/lib/types";
import { getGym2DShape } from "@/lib/track/shape2d";
import { gymColor } from "@/lib/track/gym-equipment";
import { escapeXml } from "./utils";

export function gymToSvg(shape: GymShape, ppm: number) {
  const { x, y, width, height } = getGym2DShape(shape, ppm);
  const bench = shape.kind === "gymbench";
  const radius = Math.min(width, height) * (bench ? 0.12 : 0.18);
  const detail = bench
    ? [-1, 1]
        .map(
          (side) =>
            `<rect x="${side * width * 0.39 - width * 0.014}" y="${y}" width="${width * 0.028}" height="${height}" fill="#744826"/>`
        )
        .join("")
    : `<rect x="${x + width * 0.055}" y="${y + height * 0.1}" width="${width * 0.89}" height="${height * 0.8}" fill="none" stroke="#ffe0ab" stroke-dasharray="3 2" rx="${radius * 0.65}"/>`;
  return `<g transform="translate(${shape.x * ppm},${shape.y * ppm}) rotate(${Number(shape.rotation)})"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${escapeXml(gymColor(shape))}" stroke="#64381b"/>${detail}</g>`;
}
