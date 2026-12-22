import {
  getFrameSymbol,
  SYMBOL_TRIM_COLOR,
  type FrameSymbolOptions,
} from "@/lib/track/shape2d";

/** SVG counterpart of the canvas FrameSymbol. */
export function frameSymbolToSvg(
  options: FrameSymbolOptions & { color: string }
): string {
  const { color, depth, width } = options;
  const symbol = getFrameSymbol(options);
  const { radius, y } = symbol;
  return [
    `<rect x="${symbol.x}" y="${y}" width="${width}" height="${depth}" fill="${color}" fill-opacity="${symbol.barOpacity}" rx="${radius}"/>`,
    ...symbol.posts.map(
      (x) =>
        `<rect x="${x}" y="${y}" width="${symbol.postWidth}" height="${depth}" fill="${color}" rx="${radius}"/>`
    ),
    ...symbol.openings.map(
      ([start, end]) =>
        `<line x1="${start}" y1="0" x2="${end}" y2="0" stroke="${SYMBOL_TRIM_COLOR}" stroke-width="${symbol.trimWidth}" stroke-linecap="round"/>`
    ),
  ].join("\n    ");
}
