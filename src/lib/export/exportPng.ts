import type { TrackDesign } from "../types";
import {
  designToSvg,
  getExportPixelsPerMeter,
  type Export2DOptions,
  type ExportTheme,
} from "./exportSvg";

export async function exportPng(
  design: TrackDesign,
  filename = "track.png",
  theme: ExportTheme = "dark",
  scale = 3,
  options?: Export2DOptions & { maxEdgePixels?: number }
): Promise<void> {
  const svgString = designToSvg(design, theme, options);
  const ppm = getExportPixelsPerMeter(design);
  const W = design.field.width * ppm;
  const H = design.field.height * ppm;

  // Keep the full field within mobile canvas limits, even for large layouts.
  const renderScale = options?.maxEdgePixels
    ? Math.min(scale, options.maxEdgePixels / Math.max(W, H))
    : scale;

  const svgBlob = new Blob([svgString], { type: "image/svg+xml" });
  const svgUrl = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = W * renderScale;
      canvas.height = H * renderScale;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("No 2D context"));
        return;
      }
      ctx.drawImage(img, 0, 0, W * renderScale, H * renderScale);
      URL.revokeObjectURL(svgUrl);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("PNG render failed"));
          return;
        }
        const a = document.createElement("a");
        const pngUrl = URL.createObjectURL(blob);
        a.href = pngUrl;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(pngUrl);
        resolve();
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error("SVG load failed"));
    };
    img.src = svgUrl;
  });
}
