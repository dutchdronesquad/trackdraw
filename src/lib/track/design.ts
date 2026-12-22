import { plantDefaults } from "./plants";
import { locations, locationDimensions } from "./locations";
import { gymDefaults } from "./gym-equipment";
import { resolveLine } from "./passages";
import { normalizeFrameGateDimensions } from "@trackdraw/schema/geometry/frame-gate";
import { normalizeTunnelDimensions } from "@trackdraw/schema/geometry/tunnel";
import { nanoid } from "nanoid";
import { normalizeMapReference } from "@/lib/map-reference/geometry";
import { normalizeInventoryProfile } from "@/lib/planning/inventory";
import { DEFAULT_POLYLINE_STROKE_WIDTH } from "@/lib/track/constants";
import { normalizeShapeTimingMeta } from "@/lib/track/timing";
import type {
  DiveGateShape,
  GateShape,
  PolylineShape,
  SerializedTrackDesign,
  Shape,
  TowerShape,
  TrackDesign,
  TunnelShape,
} from "@/lib/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export const nowIso = () => new Date().toISOString();

function normalizePolylinePosition(shape: PolylineShape): PolylineShape {
  const offsetX = shape.x ?? 0;
  const offsetY = shape.y ?? 0;

  return {
    ...shape,
    x: 0,
    y: 0,
    points: shape.points.map((point) => ({
      ...point,
      x: point.x + offsetX,
      y: point.y + offsetY,
    })),
  };
}

const FRAME_PROFILES = new Set<GateShape["frameProfile"]>([
  "rectangle",
  "hoop",
  "hexagon",
]);

/**
 * Closed frames keep a hoop round and a hexagon regular, and never put the
 * opening below the frame itself. Unknown profiles fall back to a post gate.
 */
function normalizeGateShape(shape: GateShape): GateShape {
  if (shape.frameProfile === undefined) return shape;
  if (!FRAME_PROFILES.has(shape.frameProfile)) {
    const postGate = { ...shape };
    delete postGate.frameProfile;
    delete postGate.elevation;
    return postGate;
  }
  return { ...shape, ...normalizeFrameGateDimensions(shape) };
}

const TUNNEL_PROFILES = new Set<TunnelShape["profile"]>([
  "rectangle",
  "round",
  "hexagon",
]);

/**
 * Tunnels keep a round or hexagonal section regular and fall back to a
 * rectangle for an unknown profile.
 */
function normalizeTunnelShape(shape: TunnelShape): TunnelShape {
  const profile = TUNNEL_PROFILES.has(shape.profile)
    ? shape.profile
    : "rectangle";
  return { ...shape, ...normalizeTunnelDimensions({ ...shape, profile }) };
}

export function normalizeShape(shape: Shape): Shape {
  if (
    shape.kind === "gymbench" ||
    shape.kind === "vaultingbox" ||
    shape.kind === "tree" ||
    shape.kind === "hedge"
  ) {
    const defaults =
      shape.kind === "tree" || shape.kind === "hedge"
        ? plantDefaults[shape.kind]
        : gymDefaults[shape.kind];
    const result = { ...shape };
    for (const key of ["length", "depth", "height"] as const)
      if (!Number.isFinite(result[key]) || result[key] <= 0)
        result[key] = defaults[key];
    return result;
  }
  if (shape.kind === "tunnel") {
    return normalizeShapeTimingMeta({
      ...normalizeTunnelShape(shape),
      frontOffsetDeg: shape.frontOffsetDeg ?? 0,
    });
  }

  if (shape.kind === "gate") {
    return normalizeShapeTimingMeta({
      ...normalizeGateShape(shape),
      frontOffsetDeg: shape.frontOffsetDeg ?? 0,
    });
  }

  if (shape.kind === "polyline") {
    return normalizeShapeTimingMeta({
      ...normalizePolylinePosition(shape),
      frontOffsetDeg: shape.frontOffsetDeg ?? 0,
      arrowSpacing: shape.arrowSpacing ?? 15,
      strokeWidth: shape.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH,
      smooth: true,
    });
  }

  if (shape.kind === "ladder") {
    return normalizeShapeTimingMeta({
      ...shape,
      frontOffsetDeg: shape.frontOffsetDeg ?? 0,
      elevation: shape.elevation ?? 0,
    });
  }

  if (shape.kind === "divegate") {
    const { size: legacySize, ...rest } = shape as DiveGateShape & {
      size?: number;
    };
    return normalizeShapeTimingMeta({
      ...rest,
      width: shape.width ?? legacySize ?? 2.8,
      frontOffsetDeg: shape.frontOffsetDeg ?? 0,
    });
  }

  if (shape.kind === "tower") {
    const tower = shape as TowerShape;
    return normalizeShapeTimingMeta({
      ...tower,
      width: tower.width ?? 2,
      height: tower.height ?? 2,
      levels: Math.max(1, Math.min(4, Math.round(tower.levels ?? 1))),
      elevation: Math.max(0, tower.elevation ?? 0),
      frontOffsetDeg: tower.frontOffsetDeg ?? 0,
    });
  }

  return normalizeShapeTimingMeta({
    ...shape,
    frontOffsetDeg: shape.frontOffsetDeg ?? 0,
  });
}

function normalizeShapes(shapes: Shape[]) {
  const normalizedShapes = shapes.map(normalizeShape);
  const shapeById = Object.fromEntries(
    normalizedShapes.map((shape) => [shape.id, shape] as const)
  );
  for (const shape of normalizedShapes) {
    if (shape.kind === "polyline")
      shape.points = resolveLine(shape, (id) => shapeById[id]).points;
    if (shape.kind !== "polyline" || (!shape.leadIn && !shape.startFinishId))
      continue;
    const branch = shape.leadIn;
    const pads = branch?.padsId
      ? shapeById[branch.padsId]
      : normalizedShapes.find((s) => s.kind === "startfinish");
    if (
      !shape.closed ||
      !shape.startFinishId ||
      shapeById[shape.startFinishId]?.kind !== "gate" ||
      pads?.kind !== "startfinish" ||
      !Array.isArray(branch?.points) ||
      branch.points.length < 2 ||
      !branch.points.every(
        (p) =>
          p &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.y) &&
          Number.isFinite(p.z ?? 0)
      )
    ) {
      delete shape.leadIn;
      delete shape.startFinishId;
      continue;
    }
    shape.leadIn = {
      padsId: pads.id,
      points: branch.points.map((p, i) =>
        i ? { x: p.x, y: p.y, z: p.z ?? 0 } : { x: pads.x, y: pads.y, z: 0 }
      ),
    };
  }
  return {
    shapeById,
    shapeOrder: normalizedShapes.map((shape) => shape.id),
  };
}

function hasNormalizedShapeStorage(
  design: TrackDesign | SerializedTrackDesign
): design is TrackDesign {
  return (
    Array.isArray((design as Partial<TrackDesign>).shapeOrder) &&
    isRecord((design as Partial<TrackDesign>).shapeById)
  );
}

function getRawDesignShapes(
  design: TrackDesign | SerializedTrackDesign
): Shape[] {
  if (hasNormalizedShapeStorage(design)) {
    return design.shapeOrder
      .map((id) => design.shapeById[id])
      .filter((shape): shape is Shape => Boolean(shape));
  }

  if (Array.isArray((design as Partial<SerializedTrackDesign>).shapes)) {
    return (design as SerializedTrackDesign).shapes.filter(
      (shape): shape is Shape => Boolean(shape)
    );
  }

  return [];
}

export function getDesignShapes(design: TrackDesign): Shape[] {
  return getRawDesignShapes(design);
}

export function getDesignShapeById(design: TrackDesign, id: string) {
  if (isRecord((design as Partial<TrackDesign>).shapeById)) {
    return (design as Partial<TrackDesign>).shapeById?.[id] ?? null;
  }

  if (
    Array.isArray((design as unknown as Partial<SerializedTrackDesign>).shapes)
  ) {
    return (
      (design as unknown as SerializedTrackDesign).shapes.find(
        (shape) => shape?.id === id
      ) ?? null
    );
  }

  return null;
}

export function serializeDesign(
  design: TrackDesign,
  options: { includeMapReference?: boolean } = {}
): SerializedTrackDesign {
  return {
    id: design.id,
    version: design.version,
    title: design.title,
    description: design.description,
    tags: design.tags,
    authorName: design.authorName,
    inventory: normalizeInventoryProfile(design.inventory),
    ...(design.location && { location: design.location }),
    field: design.field,
    mapReference:
      options.includeMapReference === false
        ? null
        : normalizeMapReference(design.mapReference),
    shapes: getDesignShapes(design),
    createdAt: design.createdAt,
    updatedAt: design.updatedAt,
  };
}

export function serializeDesignForShare(
  design: TrackDesign
): SerializedTrackDesign {
  const shared = serializeDesign(design, { includeMapReference: false });
  if (design.location) shared.location = { id: design.location.id };
  return shared;
}

function migrateV1ShapeRotations(
  shapeById: Record<string, Shape>
): Record<string, Shape> {
  const result: Record<string, Shape> = {};
  for (const [id, shape] of Object.entries(shapeById)) {
    if (
      shape.kind === "gate" ||
      shape.kind === "ladder" ||
      shape.kind === "tower"
    ) {
      result[id] = {
        ...shape,
        rotation: ((shape.rotation ?? 0) - 180 + 360) % 360,
      };
    } else {
      result[id] = shape;
    }
  }
  return result;
}

export function normalizeDesign(
  design: TrackDesign | SerializedTrackDesign
): TrackDesign {
  const { location: rawLocation, ...base } = design;
  let location: TrackDesign["location"];
  let field = design.field;
  const venue = locations.find((item) => item.id === rawLocation?.id);
  if (venue && rawLocation) {
    location = { id: venue.id };
    const previous = rawLocation.previousDimensions;
    if (
      previous &&
      Number.isFinite(previous.width) &&
      previous.width > 0 &&
      Number.isFinite(previous.height) &&
      previous.height > 0
    ) {
      const { width, height, ceilingHeight } = previous;
      location.previousDimensions = { width, height };
      const offset = rawLocation.courseOffset;
      if (offset && Number.isFinite(offset.x) && Number.isFinite(offset.y)) {
        location.courseOffset = { x: offset.x, y: offset.y };
      }
      if (
        ceilingHeight !== undefined &&
        Number.isFinite(ceilingHeight) &&
        ceilingHeight > 0
      )
        location.previousDimensions.ceilingHeight = ceilingHeight;
    }
    field = { ...field, ...locationDimensions(venue.id) };
  }
  if (
    field?.ceilingHeight !== undefined &&
    (!Number.isFinite(field.ceilingHeight) || field.ceilingHeight <= 0)
  ) {
    field = { ...field };
    delete field.ceilingHeight;
  }
  const inputVersion = (design as { version?: number }).version;
  const { shapeById, shapeOrder } = normalizeShapes(getRawDesignShapes(design));
  const migratedShapeById =
    inputVersion === 1 || inputVersion === undefined
      ? migrateV1ShapeRotations(shapeById)
      : shapeById;
  return {
    ...base,
    ...(location && { location }),
    field,
    version: 2,
    inventory: normalizeInventoryProfile(
      (design as Partial<TrackDesign>).inventory
    ),
    mapReference: normalizeMapReference(
      (design as Partial<TrackDesign>).mapReference
    ),
    shapeById: migratedShapeById,
    shapeOrder,
  };
}

export function createDefaultDesign(id = nanoid()): TrackDesign {
  const timestamp = nowIso();
  return {
    id,
    version: 2,
    title: "New Track",
    description: "",
    tags: [],
    authorName: "",
    inventory: normalizeInventoryProfile(),
    field: { width: 60, height: 40, origin: "tl", gridStep: 1, ppm: 20 },
    mapReference: null,
    shapeOrder: [],
    shapeById: {},
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function parseDesign(value: unknown): TrackDesign | null {
  if (!isRecord(value)) return null;
  if (!isRecord(value.field)) return null;
  if (
    ![value.field.width, value.field.height].every(
      (size) => typeof size === "number" && Number.isFinite(size) && size > 0
    )
  )
    return null;
  if (!Array.isArray(value.shapes) && !Array.isArray(value.shapeOrder)) {
    return null;
  }

  return normalizeDesign(
    value as unknown as TrackDesign | SerializedTrackDesign
  );
}
