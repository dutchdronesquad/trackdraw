import { nanoid } from "nanoid";
import {
  createCatalogShapeDraft,
  GYM_BENCH_ID,
  VAULTING_BOX_ID,
  TINY_WHOOP_SQUARE_GATE_ELEMENT_ID,
  TINY_WHOOP_HOOP_ELEMENT_ID,
  TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID,
  TINY_WHOOP_TUNNEL_ELEMENT_ID,
  type TrackElementCatalogId,
  TRACKDRAW_FLAG_ELEMENT_ID,
  TRACKDRAW_GATE_ELEMENT_ID,
  TRACKDRAW_LADDER_ELEMENT_ID,
  TRACKDRAW_START_FINISH_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import { createDefaultDesign, nowIso } from "@/lib/track/design";
import type { ShapeDraft, TrackDesign } from "@/lib/types";

export interface StarterLayout {
  id: string;
  name: string;
  title: string;
  description: string;
  field?: { width: number; height: number; ceilingHeight: number };
  shapes: ShapeDraft[];
}

export type StarterLayoutTranslate = (
  key: string,
  values?: Record<string, string | number | Date>
) => string;

type StarterLayoutTextField = "name" | "title" | "description";

const gate = (x: number, y: number, rotation = 0, color = "#3b82f6") => ({
  ...createCatalogShapeDraft(TRACKDRAW_GATE_ELEMENT_ID, {
    x,
    y,
    rotation,
    color,
  }),
});

const ladder = (x: number, y: number, rotation = 0, color = "#8b5cf6") => ({
  ...createCatalogShapeDraft(TRACKDRAW_LADDER_ELEMENT_ID, {
    x,
    y,
    rotation,
    color,
  }),
});

const startFinish = (
  x: number,
  y: number,
  rotation = 0,
  color = "#f59e0b"
) => ({
  ...createCatalogShapeDraft(TRACKDRAW_START_FINISH_ELEMENT_ID, {
    x,
    y,
    rotation,
    color,
  }),
});

const flag = (x: number, y: number, rotation = 0, color = "#ef4444") => ({
  ...createCatalogShapeDraft(TRACKDRAW_FLAG_ELEMENT_ID, {
    x,
    y,
    rotation,
    color,
  }),
});

export const gymField = { width: 22.3, height: 15.4, ceilingHeight: 5.5 };

function gymItem(
  id: TrackElementCatalogId,
  x: number,
  y: number,
  rotation = 0,
  elevation?: number
): ShapeDraft {
  const item = createCatalogShapeDraft(id, {
    x,
    y,
    rotation,
    includeCatalogMetadata: true,
  });
  return item.kind === "gate" && elevation !== undefined
    ? { ...item, elevation }
    : item;
}

export const starterLayouts: StarterLayout[] = [
  {
    id: "open-practice",
    name: "Open practice",
    title: "Open Practice Layout",
    description: "Open flow with a start area and room to build your own lap.",
    shapes: [
      startFinish(0, 0),
      flag(-2.8, 0, 180),
      flag(2.8, 0),
      gate(0, 5),
      gate(-4, 11, -18),
      gate(4, 17, 18),
    ],
  },
  {
    id: "compact-race-start",
    name: "Compact race start",
    title: "Compact Race Start",
    description: "Tight opening with an immediate gate line and early turn.",
    shapes: [
      startFinish(0, 0),
      gate(0, 4.5),
      gate(0, 9),
      gate(4.5, 14, 20),
      gate(-4, 19, -24),
      flag(7, 14.5, 180),
      flag(-6.5, 19.5),
    ],
  },
  {
    id: "technical-ladder-line",
    name: "Technical ladder line",
    title: "Technical Ladder Line",
    description:
      "First gate, two ladders, and a follow-up gate for quick rhythm.",
    shapes: [
      startFinish(0, 0),
      gate(0, 5),
      ladder(0, 11),
      ladder(0, 19),
      gate(3.8, 25, 18),
      flag(-3.5, 15, 180),
      flag(3.5, 15),
    ],
  },
  {
    id: "tiny-whoop-gym",
    name: "Tiny Whoop gym",
    title: "Tiny Whoop gym",
    description: "Fly through a tunnel and over a bench and vaulting box.",
    field: gymField,
    shapes: [
      gymItem(GYM_BENCH_ID, -5, -4, 90),
      gymItem(VAULTING_BOX_ID, 5, 4, 90),
      gymItem(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID, -5, -4, 90, 0.32),
      gymItem(TINY_WHOOP_TUNNEL_ELEMENT_ID, 2, -4, 90),
      gymItem(TINY_WHOOP_HOOP_ELEMENT_ID, 8, 0, 180),
      gymItem(TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID, 5, 4, 270, 1.1),
      gymItem(TINY_WHOOP_SQUARE_GATE_ELEMENT_ID, -3, 4, 270),
      gymItem(TINY_WHOOP_HOOP_ELEMENT_ID, -8, 0, 0),
      {
        kind: "polyline",
        x: 0,
        y: 0,
        rotation: 0,
        closed: true,
        smooth: true,
        strokeWidth: 0.045,
        showArrows: true,
        points: [
          { x: -5, y: -4, z: 0.6 },
          { x: 0, y: -4, z: 0.32 },
          { x: 2, y: -4, z: 0.32 },
          { x: 4, y: -4, z: 0.32 },
          { x: 7, y: -3, z: 0.46 },
          { x: 8, y: 0, z: 0.43 },
          { x: 7, y: 3, z: 1.13 },
          { x: 5, y: 4, z: 1.38 },
          { x: -3, y: 4, z: 0.43 },
          { x: -7, y: 3, z: 0.45 },
          { x: -8, y: 0, z: 0.43 },
          { x: -7, y: -3, z: 0.55 },
        ],
      },
    ],
  },
];

const starterLayoutMap = new Map(
  starterLayouts.map((layout) => [layout.id, layout])
);

function getStarterLayoutText(
  layout: StarterLayout,
  field: StarterLayoutTextField,
  t: StarterLayoutTranslate
) {
  return t(`starterLayouts.layouts.${layout.id}.${field}`);
}

export function getStarterLayoutById(id: string | null | undefined) {
  if (!id) return null;
  return starterLayoutMap.get(id) ?? null;
}

export function getStarterLayoutName(
  layout: StarterLayout,
  t: StarterLayoutTranslate
) {
  return getStarterLayoutText(layout, "name", t);
}

export function getStarterLayoutTitle(
  layout: StarterLayout,
  t: StarterLayoutTranslate
) {
  return getStarterLayoutText(layout, "title", t);
}

export function getStarterLayoutDescription(
  layout: StarterLayout,
  t: StarterLayoutTranslate
) {
  return getStarterLayoutText(layout, "description", t);
}

export function createStarterLayoutDesign(
  layoutId: string
): TrackDesign | null {
  const layout = getStarterLayoutById(layoutId);
  if (!layout) return null;

  const base = createDefaultDesign();
  if (layout.field) Object.assign(base.field, layout.field);
  const timestamp = nowIso();

  // Center shapes in the field
  const xs = layout.shapes.map((s) => s.x);
  const ys = layout.shapes.map((s) => s.y);
  const shapeCenterX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const shapeCenterY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const offsetX = base.field.width / 2 - shapeCenterX;
  const offsetY = base.field.height / 2 - shapeCenterY;

  const shapes = layout.shapes.map((shape) => ({
    ...shape,
    id: nanoid(),
    ...(shape.kind === "polyline"
      ? {
          points: shape.points.map((p) => ({
            ...p,
            x: p.x + offsetX,
            y: p.y + offsetY,
          })),
        }
      : { x: shape.x + offsetX, y: shape.y + offsetY }),
  }));

  return {
    ...base,
    title: layout.title,
    shapeOrder: shapes.map((shape) => shape.id),
    shapeById: Object.fromEntries(shapes.map((shape) => [shape.id, shape])),
    updatedAt: timestamp,
  };
}
