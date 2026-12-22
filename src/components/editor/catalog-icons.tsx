import type { TrackElementIconId } from "@/lib/track/elements/catalog";
import type { CatalogBrowserEntry } from "@/lib/editor/placement-catalog";
import { cn } from "@/lib/utils";

/** A glyph part on a 24 grid: a solid even-odd shape, or a stroked line. */
type GlyphPart = { d: string; stroke?: number };

/**
 * White glyphs for the catalog tiles. One glyph per physical shape, drawn as
 * simple solid shapes so they stay readable at small sizes.
 */
const glyphs: Record<TrackElementIconId, GlyphPart[]> = {
  gate: [{ d: "M4 21V3h16v18h-2.5V5.5h-11V21z" }],
  "gate-square": [{ d: "M4 4h16v16h-16zM6.5 6.5h11v11h-11z" }],
  "gate-hoop": [
    {
      d: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0 -16zM12 6.5a5.5 5.5 0 1 0 0 11.0a5.5 5.5 0 1 0 0 -11.0z",
    },
  ],
  "gate-hexagon": [
    {
      d: "M7.38 4L16.62 4L21.24 12L16.62 20L7.38 20L2.76 12zM8.82 6.5L15.18 6.5L18.35 12L15.18 17.5L8.82 17.5L5.65 12z",
    },
  ],
  ladder: [
    { d: "M5.5 21V2h13v19H16v-3.83H8V21zM8 4.5h8v3.83h-8zM8 10.83h8v3.84h-8z" },
  ],
  "ladder-topless": [
    { d: "M5.5 2h2.5v19h-2.5z" },
    { d: "M16 2h2.5v19h-2.5z" },
    { d: "M8 6.5h8v2.5h-8z" },
    { d: "M8 12.5h8v2.5h-8z" },
  ],
  tower: [
    { d: "M5 2h14v9h-14zM7.5 4.5h9v4h-9z" },
    { d: "M6 11L9 11L5 21L2 21z" },
    { d: "M15 11L18 11L22 21L19 21z" },
    { d: "M7.5 14.5 16.5 19.5M16.5 14.5 7.5 19.5", stroke: 2.2 },
  ],
  "tower-double": [{ d: "M5 21V3h14v18h-2.5v-7.75h-9V21zM7.5 5.5h9v5.25h-9z" }],
  divegate: [
    {
      d: "M1.00 6.00L14.00 6.00L22.00 13.00L9.00 13.00zM4.81 7.43L9.54 11.57L18.19 11.57L13.46 7.43z",
    },
    { d: "M11.25 1.5h2.5v6h-2.5z" },
    { d: "M11.25 13.5h2.5v3.5h-2.5z" },
    { d: "M8 16.5L17 16.5L12.5 21.5z" },
  ],
  "divegate-arch": [
    {
      d: "M1.00 2.00L14.00 2.00L22.00 9.00L9.00 9.00zM4.81 3.43L9.54 7.57L18.19 7.57L13.46 3.43z",
    },
    { d: "M8 9h3v12h-3z" },
    { d: "M19 9h3v12h-3z" },
    { d: "M14 11h2.5v4h-2.5z" },
    { d: "M12 14.5L18.5 14.5L15.25 18.5z" },
  ],
  "divegate-launch": [
    {
      d: "M1.00 10.00L14.00 10.00L22.00 17.00L9.00 17.00zM4.81 11.43L9.54 15.57L18.19 15.57L13.46 11.43z",
    },
    { d: "M8 17h3v4h-3z" },
    { d: "M19 17h3v4h-3z" },
    { d: "M11.25 6h2.5v6.5h-2.5z" },
    { d: "M8 6.5L17 6.5L12.5 1.5z" },
  ],
  barrier: [
    { d: "M2.5 3h2.5v18h-2.5z" },
    { d: "M19 3h2.5v18h-2.5z" },
    {
      d: "M5 5h14v10h-14zM7.5 7.5L11.5 10L7.5 12.5zM12.5 7.5L16.5 10L12.5 12.5z",
    },
  ],
  "barrier-hurdle": [
    { d: "M2 15h20v3.5h-20z" },
    { d: "M4 18.5h2.5v2.5h-2.5z" },
    { d: "M17.5 18.5h2.5v2.5h-2.5z" },
    { d: "M5 12C6.5 5.5 15 4.5 17.5 9", stroke: 2.8 },
    { d: "M14.2 9.2L21.2 8.2L18.6 13.6z" },
  ],
  "barrier-fence": [
    { d: "M2.5 21L2.5 7L4.25 4L6.0 7L6.0 21z" },
    { d: "M10.25 21L10.25 7L12.0 4L13.75 7L13.75 21z" },
    { d: "M18 21L18 7L19.75 4L21.5 7L21.5 21z" },
    { d: "M2 9.5h20v2.6h-20z" },
    { d: "M2 15.5h20v2.6h-20z" },
  ],
  "barrier-net": [
    {
      d: "M2 3h20v13h-20zM6.5 5.5L8.5 7.5L6.5 9.5L4.5 7.5zM12 5.5L14 7.5L12 9.5L10 7.5zM17.5 5.5L19.5 7.5L17.5 9.5L15.5 7.5zM6.5 10.3L8.5 12.3L6.5 14.3L4.5 12.3zM12 10.3L14 12.3L12 14.3L10 12.3zM17.5 10.3L19.5 12.3L17.5 14.3L15.5 12.3zM9.25 8.6L10.55 9.9L9.25 11.200000000000001L7.95 9.9zM14.75 8.6L16.05 9.9L14.75 11.200000000000001L13.45 9.9z",
    },
    { d: "M4.5 16h2.5v5h-2.5z" },
    { d: "M17 16h2.5v5h-2.5z" },
  ],
  tunnel: [
    {
      d: "M4.03 8.10L15.90 8.10L15.90 20.22L20.50 16L20.50 4L8.50 4z",
    },
    {
      d: "M2.50 9.50L2.50 21.50L14.50 21.50L14.50 9.50zM12.10 19.10L4.90 19.10L4.90 11.90L12.10 11.90z",
    },
  ],
  "tunnel-round": [
    {
      d: "M12.95 4.20L11.50 4.80L10.26 5.76L7.58 8.21L8.32 8.11L8.44 8.10L8.56 8.10L8.68 8.11L10.24 8.32L10.36 8.34L10.47 8.37L10.59 8.41L12.04 9.01L12.15 9.06L12.25 9.12L12.35 9.19L13.59 10.15L13.69 10.23L13.77 10.31L13.85 10.41L14.81 11.65L14.88 11.75L14.94 11.85L14.99 11.96L15.59 13.41L15.63 13.53L15.66 13.64L15.68 13.76L15.89 15.32L15.90 15.44L15.90 15.56L15.89 15.68L15.71 17.02L18.74 14.24L19.70 13L20.30 11.55L20.50 10L20.30 8.45L19.70 7L18.74 5.76L17.50 4.80L16.05 4.20L14.50 4z",
    },
    {
      d: "M14.30 13.95L13.70 12.50L12.74 11.26L11.50 10.30L10.05 9.70L8.50 9.50L6.95 9.70L5.50 10.30L4.26 11.26L3.30 12.50L2.70 13.95L2.50 15.50L2.70 17.05L3.30 18.50L4.26 19.74L5.50 20.70L6.95 21.30L8.50 21.50L10.05 21.30L11.50 20.70L12.74 19.74L13.70 18.50L14.30 17.05L14.50 15.50zM11.96 16.43L11.60 17.29L11.03 18.03L10.29 18.60L9.43 18.96L8.50 19.08L7.57 18.96L6.71 18.60L5.97 18.03L5.40 17.29L5.04 16.43L4.92 15.50L5.04 14.57L5.40 13.71L5.97 12.97L6.71 12.40L7.57 12.04L8.50 11.92L9.43 12.04L10.29 12.40L11.03 12.97L11.60 13.71L11.96 14.57L12.08 15.50z",
    },
  ],
  "tunnel-hexagon": [
    {
      d: "M11.44 4L6.96 8.10L13.17 8.10L17.44 15.50L15.80 18.35L18.36 16L21.83 10L18.36 4z",
    },
    {
      d: "M12.36 9.50L5.44 9.50L1.97 15.50L5.44 21.50L12.36 21.50L15.83 15.50zM10.98 19.10L6.82 19.10L4.74 15.50L6.82 11.90L10.98 11.90L13.06 15.50z",
    },
  ],
  flag: [{ d: "M4.5 2h2.5v19h-2.5z" }, { d: "M7 3c7 0 12 4 11.5 12H7z" }],
  tree: [{ d: "M10 22v-6H6a4 4 0 0 1-1-8 7 7 0 0 1 14 0 4 4 0 0 1-1 8h-4v6z" }],
  hedge: [{ d: "M2 19V9q1-5 5-2 4-5 8 0 5-3 7 2v10z" }],
  gymbench: [{ d: "M1 7h22v3H1zM4 10h3v7H4zM17 10h3v7h-3zM7 13h10v2H7z" }],
  vaultingbox: [
    { d: "M4 4h16v4H4zM5 9h14l.5 3h-15zM4 13h16l.5 3h-17zM3 17h18v3H3z" },
  ],
  cone: [
    { d: "M10 3L14 3L18 18.5L6 18.5zM8.27 9.5L15.73 9.5L16.4 12L7.6 12z" },
    { d: "M3 18.5h18v2.5h-18z" },
  ],
  startfinish: [
    { d: "M2 6h5.5v12h-5.5z" },
    { d: "M9.25 6h5.5v12h-5.5z" },
    { d: "M16.5 6h5.5v12h-5.5z" },
  ],
  label: [{ d: "M4 3h16v3h-16z" }, { d: "M10.5 3h3v18h-3z" }],
};

/** Tile colour per element type; the icon id prefix names the type. */
const tileColors: Record<string, string> = {
  gate: "#2563eb",
  ladder: "#7c3aed",
  tower: "#db2777",
  divegate: "#0d9488",
  barrier: "#a16207",
  tunnel: "#4d7c0f",
  flag: "#dc2626",
  tree: "#15803d",
  hedge: "#4d7c0f",
  gymbench: "#a16207",
  vaultingbox: "#b45309",
  cone: "#ea580c",
  startfinish: "#475569",
  label: "#475569",
};

export function getCatalogIconColor(icon: TrackElementIconId) {
  return tileColors[icon.split("-")[0]] ?? tileColors.label;
}

/** The icon id of a catalog row, falling back to the tool's base shape. */
export function getCatalogEntryIconId(
  item: Pick<CatalogBrowserEntry, "entry" | "toolId">
): TrackElementIconId {
  return item.entry.render2d?.icon ?? item.toolId;
}

export function CatalogTileIcon({
  icon,
  className,
}: {
  icon: TrackElementIconId;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      data-icon={icon}
    >
      <rect width="24" height="24" rx="6" fill={getCatalogIconColor(icon)} />
      <g transform="translate(4 4) scale(0.6667)" fill="#fff" stroke="#fff">
        {glyphs[icon].map((part) =>
          part.stroke ? (
            <path
              key={part.d}
              d={part.d}
              fill="none"
              strokeWidth={part.stroke}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path key={part.d} d={part.d} fillRule="evenodd" stroke="none" />
          )
        )}
      </g>
    </svg>
  );
}
