export function sizeTagMetrics(
  ppm: number,
  viewportScale: number,
  text: string
) {
  // Annotations follow screen pixels, rather than growing with small-field zoom.
  const fontSize =
    Math.min(16, Math.max(10, ppm * 0.16)) / Math.max(0.15, viewportScale);
  const glyphSize = fontSize * 0.9;
  const padX = fontSize * 0.6;
  const gap = fontSize * 0.4;
  const textWidth = text.length * fontSize * 0.6;
  const height = fontSize * 1.7;
  const width = padX * 2 + glyphSize + gap + textWidth;
  return {
    fontSize,
    glyphSize,
    padX,
    gap,
    height,
    width,
    offset: fontSize * 0.8,
  };
}
