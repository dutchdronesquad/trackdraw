export interface FlythroughProgress {
  progress: number;
  encodedFrames: number;
  totalFrames: number;
  videoDurationSeconds: number;
}

export type FlythroughTheme = "dark" | "light";

export const FLYTHROUGH_QUALITIES = {
  standard: { width: 1280, height: 720, bitrate: 8_000_000 },
  high: { width: 1920, height: 1080, bitrate: 20_000_000 },
  ultra: { width: 3840, height: 2160, bitrate: 50_000_000 },
} as const;

export type FlythroughQuality = keyof typeof FLYTHROUGH_QUALITIES;
export const DEFAULT_FLYTHROUGH_QUALITY: FlythroughQuality = "high";
