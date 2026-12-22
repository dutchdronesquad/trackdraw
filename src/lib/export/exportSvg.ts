import type {
  GymShape,
  BarrierShape,
  TrackDesign,
  Shape,
  ShapeKind,
  GateShape,
  FlagShape,
  ConeShape,
  LabelShape,
  PolylineShape,
  StartFinishShape,
  LadderShape,
  TowerShape,
  DiveGateShape,
  TunnelShape,
} from "../types";
import { passageBadges } from "@/lib/track/passage-labels";
import { getDesignShapes } from "../track/design";
import {
  getObstacleNumberMap,
  isNumberedObstacle,
} from "../track/obstacleNumbering";
import {
  formatCompactFieldSize,
  type MeasurementUnitSystem,
} from "../track/units";
import {
  getDiveGate2DShape,
  getFlag2DShape,
  getGate2DShape,
  getLadder2DShape,
  getTower2DShape,
  getTunnel2DShape,
} from "../track/shape2d";
import { gymToSvg } from "./svg/gym-equipment";
import { barrierToSvg } from "./svg/barrier";
import { coneToSvg } from "./svg/cone";
import { diveGateToSvg } from "./svg/divegate";
import { flagToSvg } from "./svg/flag";
import { gateToSvg } from "./svg/gate";
import { labelToSvg } from "./svg/label";
import { ladderToSvg } from "./svg/ladder";
import { polylineToSvg } from "./svg/polyline";
import { startfinishToSvg } from "./svg/startfinish";
import { towerToSvg } from "./svg/tower";
import { tunnelToSvg } from "./svg/tunnel";
import { escapeXml, m } from "./svg/utils";

const MIN_EXPORT_GRID_SPACING_PX = 8;

function getExportGridStepPx(gridStepMeters: number, ppm: number) {
  return Math.max(m(gridStepMeters, ppm), MIN_EXPORT_GRID_SPACING_PX);
}

const shapeToSvgDispatch: Record<
  ShapeKind,
  (shape: Shape, ppm: number, index: number, theme: ExportTheme) => string
> = {
  gymbench: (shape, ppm) => gymToSvg(shape as GymShape, ppm),
  vaultingbox: (shape, ppm) => gymToSvg(shape as GymShape, ppm),
  barrier: (shape, ppm) => barrierToSvg(shape as BarrierShape, ppm),
  gate: (shape, ppm) => gateToSvg(shape as GateShape, ppm),
  flag: (shape, ppm) => flagToSvg(shape as FlagShape, ppm),
  cone: (shape, ppm) => coneToSvg(shape as ConeShape, ppm),
  label: (shape, ppm) => labelToSvg(shape as LabelShape, ppm),
  polyline: (shape, ppm, index, theme) =>
    polylineToSvg(shape as PolylineShape, ppm, index, theme),
  startfinish: (shape, ppm) => startfinishToSvg(shape as StartFinishShape, ppm),
  ladder: (shape, ppm) => ladderToSvg(shape as LadderShape, ppm),
  tower: (shape, ppm) => towerToSvg(shape as TowerShape, ppm),
  divegate: (shape, ppm) => diveGateToSvg(shape as DiveGateShape, ppm),
  tunnel: (shape, ppm) => tunnelToSvg(shape as TunnelShape, ppm),
};

function getNumberedShapeBounds(shape: Shape, ppm: number) {
  switch (shape.kind) {
    case "flag":
      return getFlag2DShape(shape, ppm).bounds;
    case "gate": {
      const { width, depth } = getGate2DShape(shape, ppm);
      return { x: -width / 2, y: -depth / 2, width, height: depth };
    }
    case "tunnel": {
      const { width, length } = getTunnel2DShape(shape, ppm);
      return { x: -width / 2, y: -length / 2, width, height: length };
    }
    case "ladder": {
      const { width, depth } = getLadder2DShape(shape, ppm);
      return { x: -width / 2, y: -depth / 2, width, height: depth };
    }
    case "tower": {
      const { width, totalDepth } = getTower2DShape(shape, ppm);
      return { x: -width / 2, y: -totalDepth / 2, width, height: totalDepth };
    }
    case "divegate": {
      const diveGate = getDiveGate2DShape(shape, ppm);
      if (diveGate.variant === "arch" || diveGate.variant === "launch") {
        return diveGate.bounds;
      }

      const { size, visibleDepth } = diveGate;
      return {
        x: -size / 2,
        y: -visibleDepth / 2,
        width: size,
        height: visibleDepth,
      };
    }
    default:
      return null;
  }
}

function rotatePoint(
  point: { x: number; y: number },
  rotation: number
): { x: number; y: number } {
  const radians = (rotation * Math.PI) / 180;
  return {
    x: point.x * Math.cos(radians) - point.y * Math.sin(radians),
    y: point.x * Math.sin(radians) + point.y * Math.cos(radians),
  };
}

function obstacleNumbersToSvg(
  design: TrackDesign,
  shapes: Shape[],
  ppm: number,
  theme: ExportTheme,
  boundsCache?: Map<string, ReturnType<typeof getNumberedShapeBounds>>
) {
  const obstacleNumberMap = getObstacleNumberMap(design);
  if (!obstacleNumberMap.size) return "";

  const badges = passageBadges(design);
  const badgeFill = theme === "dark" ? "#111827" : "#0f172a";
  const badgeStroke = theme === "dark" ? "#94a3b8" : "#cbd5e1";
  const textFill = "#f8fafc";

  return shapes
    .filter(
      (shape) => isNumberedObstacle(shape) && obstacleNumberMap.has(shape.id)
    )
    .map((shape) => {
      const number = obstacleNumberMap.get(shape.id);
      const bounds =
        boundsCache?.get(shape.id) ?? getNumberedShapeBounds(shape, ppm);
      if (!bounds || typeof number !== "number") return "";

      const localPoint = {
        x: bounds.x + bounds.width / 2,
        y: bounds.y - 16,
      };
      const rotatedPoint = rotatePoint(localPoint, shape.rotation);
      const cx = m(shape.x, ppm) + rotatedPoint.x;
      const cy = m(shape.y, ppm) + rotatedPoint.y;

      const badge = badges?.get(shape.id);
      const visits = badge
        ? `<rect x="${cx + 5}" y="${cy - 10}" width="${badge.width + 6}" height="${badge.rows.length * 16 + 4}" rx="6" fill="${badgeFill}"/>
${badge.rows.map((label, i) => `<text x="${cx + 11 + badge.width / 2}" y="${cy + 3.7 + 16 * i}" font-size="11" font-weight="700" fill="#99f6e4" text-anchor="middle">${label}</text>`).join("")}`
        : "";
      return `<g>${visits}
    <circle cx="${cx}" cy="${cy}" r="10" fill="${badgeFill}" stroke="${badgeStroke}" stroke-width="1"/>
    <text x="${cx}" y="${cy + 3.7}" font-size="11" font-weight="700" fill="${textFill}" text-anchor="middle">${number}</text>
  </g>`;
    })
    .join("");
}

export type ExportTheme = "dark" | "light";
export interface Export2DOptions {
  includeObstacleNumbers?: boolean;
  locale?: string;
  preset?: "standard" | "race-day";
  titleFallback?: string;
  unitSystem?: MeasurementUnitSystem;
}

function formatExportDate(locale?: string) {
  try {
    return new Intl.DateTimeFormat(locale || "en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date());
  }
}

/** Keep fixed-pixel annotations readable on compact fields in every 2D format. */
export function getExportPixelsPerMeter(design: TrackDesign) {
  const { width, height, ppm } = design.field;
  return Math.max(ppm, 800 / Math.max(width, height, 1));
}

export function designToSvg(
  design: TrackDesign,
  theme: ExportTheme = "dark",
  options?: Export2DOptions
): string {
  const { width, height, gridStep } = design.field;
  const ppm = getExportPixelsPerMeter(design);
  const W = m(width, ppm);
  const H = m(height, ppm);
  const rawStep = m(gridStep, ppm);
  const step = getExportGridStepPx(gridStep, ppm);
  const coarseStep = step * 5;
  const majorStep = step * 10;
  const bl = 12; // corner bracket arm length

  const isDark = theme === "dark";
  const colors = {
    bg: isDark ? "#0b0f18" : "#ffffff",
    fieldFill: isDark ? "#0c1520" : "#f8fafc",
    fieldFillOp: isDark ? "0.6" : "1",
    gridMajor: isDark ? "#1e3550" : "#c8d8e8",
    gridCoarse: isDark ? "#172c42" : "#dce8f0",
    gridMinor: isDark ? "#111f30" : "#eaf0f6",
    gridOp: isDark ? "0.85" : "0.7",
    borderGlow: isDark ? "#1a2d44" : "#b0c8e0",
    border: isDark ? "#2a4060" : "#7a9ab8",
    brackets: isDark ? "#3a5878" : "#6a8aa8",
    footerBg: isDark ? "#060a10" : "#f0f4f8",
    footerLine: isDark ? "#1e3550" : "#c0d0e0",
    footerTitle: isDark ? "#6a9abf" : "#1a3050",
    footerMeta: isDark ? "#3a6080" : "#4a6a88",
  };

  // Grid lines — three levels (kept subtle so shapes read clearly). Very fine
  // grid settings are clamped for export so large layouts do not produce
  // enormous SVG/PDF/PNG payloads.
  let gridLines = "";
  for (let x = 0; x <= W + 0.01; x += step) {
    const isMajor = Math.abs(x % majorStep) < Math.max(0.5, rawStep / 2);
    const isCoarse = !isMajor && Math.abs(x % coarseStep) < 0.5;
    const stroke = isMajor
      ? colors.gridMajor
      : isCoarse
        ? colors.gridCoarse
        : colors.gridMinor;
    const sw = isMajor ? 0.7 : isCoarse ? 0.5 : 0.3;
    gridLines += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${stroke}" stroke-width="${sw}"/>`;
  }
  for (let y = 0; y <= H + 0.01; y += step) {
    const isMajor = Math.abs(y % majorStep) < Math.max(0.5, rawStep / 2);
    const isCoarse = !isMajor && Math.abs(y % coarseStep) < 0.5;
    const stroke = isMajor
      ? colors.gridMajor
      : isCoarse
        ? colors.gridCoarse
        : colors.gridMinor;
    const sw = isMajor ? 0.7 : isCoarse ? 0.5 : 0.3;
    gridLines += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${stroke}" stroke-width="${sw}"/>`;
  }

  const shapes = getDesignShapes(design);
  const shapeBoundsCache = new Map<
    string,
    ReturnType<typeof getNumberedShapeBounds>
  >();
  const shapeMarkup = shapes
    .map((s, index) => {
      if (isNumberedObstacle(s))
        shapeBoundsCache.set(s.id, getNumberedShapeBounds(s, ppm));
      return shapeToSvgDispatch[s.kind](s, ppm, index, theme);
    })
    .join("\n  ");
  const obstacleNumberMarkup =
    options?.includeObstacleNumbers === false
      ? ""
      : obstacleNumbersToSvg(design, shapes, ppm, theme, shapeBoundsCache);
  const titleText =
    design.title.trim() || options?.titleFallback || "Untitled Track";
  const sizeText = formatCompactFieldSize(
    width,
    height,
    options?.unitSystem ?? "metric"
  );
  const dateText = formatExportDate(options?.locale);

  // Reserve separate horizontal space for the title and centred field size.
  const titleBudget = Math.max(
    1,
    Math.floor((W / 2 - sizeText.length * 3 - 24) / 7)
  );
  const footerTitle =
    titleText.length > titleBudget
      ? `${titleText.slice(0, Math.max(0, titleBudget - 1))}…`
      : titleText;
  const FOOTER = 26;
  const fBase = H - 8; // text baseline inside footer

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- Background -->
  <rect width="${W}" height="${H}" fill="${colors.bg}"/>
  <!-- Field fill -->
  <rect width="${W}" height="${H}" fill="${colors.fieldFill}" opacity="${colors.fieldFillOp}"/>
  <!-- Grid -->
  <g opacity="${colors.gridOp}">${gridLines}</g>
  <!-- Field border glow -->
  <rect x="-1.5" y="-1.5" width="${W + 3}" height="${H + 3}" stroke="${colors.borderGlow}" stroke-width="4" fill="none" opacity="0.5"/>
  <!-- Field border -->
  <rect width="${W}" height="${H}" stroke="${colors.border}" stroke-width="1" fill="none"/>
  <!-- Corner brackets -->
  <g stroke="${colors.brackets}" stroke-width="2" fill="none" stroke-linecap="square">
    <polyline points="0,${bl} 0,0 ${bl},0"/>
    <polyline points="${W - bl},0 ${W},0 ${W},${bl}"/>
    <polyline points="0,${H - bl} 0,${H} ${bl},${H}"/>
    <polyline points="${W - bl},${H} ${W},${H} ${W},${H - bl}"/>
  </g>
  <!-- Shapes -->
  ${shapeMarkup}
  <!-- Obstacle numbers -->
  ${obstacleNumberMarkup}
  <!-- Footer bar -->
  <rect x="0" y="${H - FOOTER}" width="${W}" height="${FOOTER}" fill="${colors.footerBg}" opacity="0.85"/>
  <line x1="0" y1="${H - FOOTER}" x2="${W}" y2="${H - FOOTER}" stroke="${colors.footerLine}" stroke-width="0.75"/>
  <text x="10" y="${fBase}" font-size="11" font-weight="600" fill="${colors.footerTitle}" font-family="ui-monospace,monospace">${escapeXml(footerTitle)}</text>
  <text x="${W / 2}" y="${fBase}" font-size="10" fill="${colors.footerMeta}" font-family="ui-monospace,monospace" text-anchor="middle">${sizeText}</text>
  <text x="${W - 10}" y="${fBase}" font-size="10" fill="${colors.footerMeta}" font-family="ui-monospace,monospace" text-anchor="end">${dateText}</text>
</svg>`;
}

function downloadText(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSvg(
  design: TrackDesign,
  filename = "track.svg",
  theme: ExportTheme = "dark",
  options?: Export2DOptions
): void {
  downloadText(designToSvg(design, theme, options), filename, "image/svg+xml");
}
