import {
  getResolvedAppearance,
  findShapeAppearance,
  appearanceKey,
} from "@trackdraw/schema/appearance/registry";
import { getViewerSnapshotId } from "@trackdraw/schema/snapshot/identity";
import { getLeadIn } from "./lead-in";
import { hasFlow } from "./flow-segment";
import { hasPassage } from "./passage-curve";
import { isTurn } from "./turns";
import { smoothPolyline3D } from "./geometry";
import { getDesignShapes } from "@/lib/track/design";
import { getTrackElementCatalogIdentity } from "@/lib/track/elements/catalog";
import type { PolylinePoint, Shape, TrackDesign } from "@/lib/types";
import { getDesignAssetManifest } from "@trackdraw/schema/assets/manifest";
import {
  validateViewerDesignSnapshot,
  viewerShapeSchema,
} from "@trackdraw/schema/snapshot/schema";
import { getRequiredViewer } from "@trackdraw/schema/snapshot/version";
import {
  VIEWER_SNAPSHOT_SCHEMA,
  type ViewerDesignSnapshot,
  type ViewerShape,
} from "@trackdraw/schema/snapshot/types";

// Keep both ends when reducing a sampled path to the snapshot point budget.
function portablePoints(points: PolylinePoint[]) {
  const limit = 10000;
  return points.length <= limit
    ? points
    : Array.from(
        { length: limit },
        (_, i) => points[Math.round((i * (points.length - 1)) / (limit - 1))]
      );
}

// Schema 1.3 archives cannot represent foliage. Check the installed
// contract once, without suppressing invalid dimensions on supported items.
const supportsPlants = viewerShapeSchema.safeParse({
  id: "tree",
  kind: "tree",
  x: 0,
  y: 0,
  rotation: 0,
  length: 1,
  height: 1,
  depth: 1,
}).success;

function toViewerShape(shape: Shape): ViewerShape {
  const { meta, ...rest } = shape;
  const catalog = getTrackElementCatalogIdentity(meta);
  const result = { ...rest, ...(catalog ? { meta: { catalog } } : {}) };
  if (rest.kind !== "polyline") return viewerShapeSchema.parse(result);
  const branch = getLeadIn(rest);
  const sampled =
    meta?.refinedRoute === true ||
    rest.points.some((p) => isTurn(p) || hasFlow(p) || hasPassage(p));
  let points = rest.points;
  if (sampled) {
    points = smoothPolyline3D(points, {
      closed: rest.closed,
      samplesPerSegment: 18,
    });
    if (rest.closed && points.length > 1) points.pop();
    points = portablePoints(points);
  }
  return viewerShapeSchema.parse({
    ...result,
    points,
    ...(sampled ? { smooth: false } : {}),
    leadIn: branch ? portablePoints(branch.samples) : undefined,
  });
}

/**
 * The design/display-metadata allowlist finalized in issue #859 (Phase 1).
 *
 * Explicitly excluded (never leaves this function): `id` (replaced by a
 * content-based `snapshotId`), `authorName`, `inventory`, `tags`, `description`,
 * `mapReference`, `createdAt`, the internal `shapeOrder`/`shapeById` maps
 * (flattened via `getDesignShapes`), and every `shape.meta` key except
 * `catalog`. See docs/pva/track-viewer-package-pva.md (Phase 1) for the
 * recorded decision.
 */
export function toViewerDesignSnapshot(
  design: TrackDesign
): ViewerDesignSnapshot {
  const shapes = getDesignShapes(design);
  const portable = (
    supportsPlants
      ? shapes
      : shapes.filter((s) => s.kind !== "tree" && s.kind !== "hedge")
  ).map(toViewerShape);
  const { width, height, origin, gridStep, ppm, ceilingHeight } = design.field;
  const field = {
    width,
    height,
    origin,
    gridStep,
    ppm,
    ...(ceilingHeight !== undefined ? { ceilingHeight } : {}),
    ...(design.location ? { venue: design.location.id } : {}),
  };
  const resolved = portable.flatMap((shape) => {
    const entry = getResolvedAppearance(shape.appearance);
    return entry && findShapeAppearance(shape, [entry]) ? [entry] : [];
  });
  const appearances = [
    ...new Map(
      resolved.map((entry) => [appearanceKey(entry.reference), entry])
    ).values(),
  ];
  const snapshot = {
    schema: VIEWER_SNAPSHOT_SCHEMA,
    snapshotId: "pending",
    requiredViewer: getRequiredViewer(portable, field),
    design: {
      version: 2 as const,
      title: design.title,
      field,
      shapes: portable,
      ...(appearances.length ? { appearances } : {}),
      updatedAt: design.updatedAt,
    },
    assets: getDesignAssetManifest(portable, appearances),
  };
  const validated = validateViewerDesignSnapshot(snapshot);
  return { ...validated, snapshotId: getViewerSnapshotId(validated) };
}
