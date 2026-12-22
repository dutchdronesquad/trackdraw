import { getFrameSymbol, type FrameSymbolOptions } from "@/lib/track/shape2d";

/** SVG counterpart of the canvas FrameSymbol. */
export function frameSymbolToSvg(
  options: FrameSymbolOptions & { color: string }
): string {
  const { color, width } = options;
  const { dash, lineWidth, lines, posts, postDepth, postRadius, postWidth, x } =
    getFrameSymbol(options);
  const dashAttribute = dash ? ` stroke-dasharray="${dash.join(" ")}"` : "";
  return [
    `<rect x="${x}" y="${-postDepth / 2}" width="${width}" height="${postDepth}" fill="${color}" fill-opacity="0.16"/>`,
    ...lines.map(
      (y) =>
        `<line x1="${x}" y1="${y}" x2="${-x}" y2="${y}" stroke="${color}" stroke-width="${lineWidth}"${dashAttribute}/>`
    ),
    ...posts.map(
      (postX) =>
        `<rect x="${postX}" y="${-postDepth / 2}" width="${postWidth}" height="${postDepth}" fill="${color}" rx="${postRadius}"/>`
    ),
  ].join("\n    ");
}
