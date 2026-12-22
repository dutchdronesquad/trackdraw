import {
  createDefaultDesign,
  getDesignShapes,
  normalizeDesign,
} from "./design";
import {
  createTrackElementCatalogIdentity,
  getTrackElementCatalogEntry,
  getTrackElementCatalogIdentity,
} from "./elements/catalog";
import { getShapeTimingMarker } from "./timing";
import { hasFlow } from "./flow-segment";
import { isTurn } from "./turns";
import type {
  PolylinePoint,
  RoutePassage,
  Shape,
  TrackDesign,
} from "@/lib/types";

// Only rendering/geometry fields cross from a private project into a public design.
const shapeFields = new Set([
  "id",
  "kind",
  "name",
  "x",
  "y",
  "rotation",
  "frontOffsetDeg",
  "color",
  "width",
  "height",
  "thick",
  "levels",
  "elevation",
  "radius",
  "poleHeight",
  "text",
  "fontSize",
  "project",
  "rungs",
  "tilt",
  "variant",
  "points",
  "closed",
  "strokeWidth",
  "showArrows",
  "arrowSpacing",
  "smooth",
]);

// Public team tracks are rendered by Studio. Keep the curve controls it needs,
// with explicit field selection even inside waypoints and obstacle links.
function publicPassage(link: RoutePassage): RoutePassage | undefined {
  const { obstacleId, heading, pitch, reverse, mode } = link;
  if (
    typeof obstacleId !== "string" ||
    !Number.isFinite(heading) ||
    !Number.isFinite(pitch) ||
    typeof reverse !== "boolean"
  )
    return;
  const base = { obstacleId, heading, pitch, reverse };
  switch (mode) {
    case "through":
    case "over":
      if (Number.isFinite(link.clearance))
        return { ...base, mode, clearance: link.clearance };
      break;
    case "opening":
      if (Number.isInteger(link.level) && Number.isFinite(link.aboveSill))
        return { ...base, mode, level: link.level, aboveSill: link.aboveSill };
      break;
    case "left":
    case "right":
      if (Number.isFinite(link.radius))
        return { ...base, mode, radius: link.radius };
  }
}

function coordinates({ x, y, z }: PolylinePoint) {
  return { x, y, ...(z === undefined ? {} : { z }) };
}

function publicWaypoint(point: PolylinePoint): PolylinePoint {
  const passage = point.passage && publicPassage(point.passage);
  return {
    ...coordinates(point),
    ...(isTurn(point) && { turnRadius: point.turnRadius }),
    ...(hasFlow(point) && { flow: point.flow!.slice() }),
    ...(passage && { passage }),
  };
}

export function publicTeamSnapshot(
  design: TrackDesign,
  snapshotId: string,
  timestamp = new Date().toISOString()
) {
  const now = timestamp;
  return normalizeDesign({
    id: snapshotId,
    version: 2,
    title: design.title,
    description: design.description,
    inventory: createDefaultDesign().inventory,
    ...(design.location && { location: { id: design.location.id } }),
    field: {
      width: design.field.width,
      height: design.field.height,
      origin: design.field.origin,
      gridStep: design.field.gridStep,
      ...(design.field.ceilingHeight !== undefined && {
        ceilingHeight: design.field.ceilingHeight,
      }),
      ppm: design.field.ppm,
    },
    mapReference: null,
    createdAt: now,
    updatedAt: now,
    shapes: getDesignShapes(design).map((shape) => {
      const publicShape = Object.fromEntries(
        Object.entries(shape).filter(([key]) => shapeFields.has(key))
      ) as unknown as Shape;
      if (
        shape.kind === "gymbench" ||
        shape.kind === "vaultingbox" ||
        shape.kind === "tree" ||
        shape.kind === "hedge"
      )
        Object.assign(publicShape, {
          length: shape.length,
          depth: shape.depth,
        });
      if (shape.kind === "tunnel")
        Object.assign(publicShape, {
          length: shape.length,
          profile: shape.profile,
        });
      if (shape.kind === "gate" && shape.frameProfile)
        Object.assign(publicShape, { frameProfile: shape.frameProfile });
      if (shape.kind === "polyline" && publicShape.kind === "polyline") {
        publicShape.points = shape.points.map(publicWaypoint);
        if (
          shape.leadIn &&
          typeof shape.startFinishId === "string" &&
          Array.isArray(shape.leadIn.points)
        ) {
          publicShape.startFinishId = shape.startFinishId;
          publicShape.leadIn = {
            padsId:
              typeof shape.leadIn.padsId === "string"
                ? shape.leadIn.padsId
                : undefined,
            points: shape.leadIn.points.map(coordinates),
          };
        } else if (shape.leadIn === null) {
          publicShape.leadIn = null;
        }
      }
      const catalog = getTrackElementCatalogEntry(
        getTrackElementCatalogIdentity(shape.meta)?.elementId
      );
      const timing = getShapeTimingMarker(shape);
      if (catalog || timing)
        publicShape.meta = {
          ...(catalog
            ? { catalog: createTrackElementCatalogIdentity(catalog) }
            : {}),
          ...(timing ? { timing } : {}),
        };
      const appearance = shape.appearance;
      if (appearance?.source === "registry")
        publicShape.appearance = {
          source: "registry",
          collectionId: appearance.collectionId,
          textureId: appearance.textureId,
          templateId: appearance.templateId,
        };
      return publicShape;
    }),
  });
}
