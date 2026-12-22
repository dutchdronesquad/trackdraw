import type { PlantShape } from "@/lib/types";
import { plantDefaults } from "@/lib/track/plants";
import { getPlant2DShape } from "@/lib/track/shape2d";
import { escapeXml } from "./utils";
export function plantToSvg(shape: PlantShape, ppm: number) {
  const { width, height, x, y } = getPlant2DShape(shape, ppm);
  const mark =
    shape.kind === "tree"
      ? `<ellipse rx="${width / 2}" ry="${height / 2}"/><ellipse rx="${width * 0.055}" ry="${height * 0.055}" fill="#67462f"/>`
      : `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${Math.min(width, height) * 0.13}"/>`;
  return `<g transform="translate(${shape.x * ppm},${shape.y * ppm}) rotate(${Number(shape.rotation)})" fill="${escapeXml(shape.color ?? plantDefaults[shape.kind].color)}" stroke="#225338" opacity="0.83">${mark}</g>`;
}
