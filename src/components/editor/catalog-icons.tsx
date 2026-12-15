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
  flag: [{ d: "M4.5 2h2.5v19h-2.5z" }, { d: "M7 3c7 0 12 4 11.5 12H7z" }],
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
  flag: "#dc2626",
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
