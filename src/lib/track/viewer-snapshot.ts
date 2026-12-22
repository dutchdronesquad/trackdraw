import {
  getResolvedAppearance,
  findShapeAppearance,
  appearanceKey,
} from "@trackdraw/schema/appearance/registry";
import { getViewerSnapshotId } from "@trackdraw/schema/snapshot/identity";
import { gymColor } from "./gym-equipment";
import { smoothPolyline3D } from "./geometry";
import { getDesignShapes } from "@/lib/track/design";
import { getTrackElementCatalogIdentity } from "@/lib/track/elements/catalog";
import type { GymShape, BarrierShape, Shape, TrackDesign } from "@/lib/types";
import { getDesignAssetManifest } from "@trackdraw/schema/assets/manifest";
import {
  validateViewerDesignSnapshot,
  viewerShapeSchema,
} from "@trackdraw/schema/snapshot/schema";
import { MIN_RENDERER_VERSION } from "@trackdraw/schema/snapshot/version";
import {
  VIEWER_SNAPSHOT_SCHEMA,
  type RequiredViewer,
  type ViewerDesignSnapshot,
  type ViewerShape,
} from "@trackdraw/schema/snapshot/types";

// Standalone schema v1 has no gym models. Describe the footprint with four
// vertical faces in portable exports only. Studio shares keep the native shapes.
function portableShapes(shapes: Shape[]): Exclude<Shape, GymShape>[] {
  if (
    shapes.every(
      (shape) => shape.kind !== "gymbench" && shape.kind !== "vaultingbox"
    )
  )
    return shapes;
  const result: Exclude<Shape, GymShape>[] = [];
  const used = new Set(shapes.map((s) => s.id));
  let nextId = 0;
  for (const shape of shapes) {
    if (shape.kind !== "gymbench" && shape.kind !== "vaultingbox") {
      result.push(shape);
      continue;
    }
    for (let i = 0; i < 4; i++) {
      const rotation = shape.rotation + 90 * i;
      const angle = (rotation * Math.PI) / 180;
      const distance = (i % 2 ? shape.length : shape.depth) / 2;
      let id = shape.id;
      if (i) {
        do {
          id = "gym-" + nextId++;
        } while (used.has(id));
        used.add(id);
      }
      const face: BarrierShape = {
        id,
        kind: "barrier",
        variant: "banner",
        name: shape.name,
        color: gymColor(shape),
        width: i % 2 ? shape.depth : shape.length,
        height: shape.height,
        rotation,
        x: shape.x - distance * Math.sin(angle),
        y: shape.y + distance * Math.cos(angle),
      };
      result.push(face);
    }
  }
  return result;
}

/**
 * Maps an app-internal `Shape` to the viewer-safe wire format: identical
 * render-fidelity fields, but `meta` narrowed to only the catalog-provenance
 * sub-key (everything else in that arbitrary bag - e.g. timing metadata -
 * is dropped).
 */
function toViewerShape(shape: Shape): ViewerShape {
  const { meta, ...rest } = shape;
  // The portable snapshot only understands XYZ. Bake the accepted flow
  // at export time, never when rendering, editing or autosaving the design.
  if (
    rest.kind === "polyline" &&
    (meta?.refinedRoute === true || rest.points.some((p) => p.passage))
  ) {
    const samples = smoothPolyline3D(rest.points, {
      closed: rest.closed,
      samplesPerSegment: 18,
    });
    if (rest.closed && samples.length > 1) samples.pop();
    const limit = 10000;
    rest.points =
      samples.length <= limit
        ? samples
        : Array.from(
            { length: limit },
            (_, i) =>
              samples[Math.round((i * (samples.length - 1)) / (limit - 1))]
          );
    rest.smooth = false;
  }
  const catalog = getTrackElementCatalogIdentity(meta);
  return viewerShapeSchema.parse({
    ...rest,
    ...(catalog ? { meta: { catalog } } : {}),
  });
}

function shapeCapability(shape: Shape): `shape:${string}` {
  return `shape:${shape.kind}`;
}

function computeRequiredViewer(shapes: readonly Shape[]): RequiredViewer {
  const used = new Set<string>();
  for (const shape of shapes) {
    used.add(shapeCapability(shape));
    if (shape.kind === "gate" && shape.frameProfile)
      used.add("shape:gate:closed-frame");
    if (shape.kind === "ladder" && shape.thick !== undefined)
      used.add("shape:ladder:thickness");
    if (shape.appearance?.source === "registry")
      used.add(
        `appearance:${shape.appearance.source}:${shape.appearance.templateId}`
      );
    const catalog = getTrackElementCatalogIdentity(shape.meta);
    if (catalog?.snapshot.organization) {
      used.add(`catalog:${catalog.snapshot.organization.toLowerCase()}`);
    }
  }

  return {
    schema: VIEWER_SNAPSHOT_SCHEMA,
    minRendererVersion: MIN_RENDERER_VERSION,
    // Report every capability the design's shapes actually use, not just the
    // ones the current renderer happens to recognize - intersecting with
    // RENDERER_CAPABILITIES here would silently drop the requirement for any
    // shape kind/catalog org isViewerCompatible() doesn't yet know about,
    // letting an incompatible snapshot report as compatible.
    capabilities: Array.from(used).sort(),
  };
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
  const shapes = portableShapes(getDesignShapes(design));
  const resolved = shapes.flatMap((shape) => {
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
    requiredViewer: computeRequiredViewer(shapes),
    design: {
      version: 2 as const,
      title: design.title,
      field: design.field,
      shapes: shapes.map(toViewerShape),
      ...(appearances.length ? { appearances } : {}),
      updatedAt: design.updatedAt,
    },
    assets: getDesignAssetManifest(shapes, appearances),
  };
  const validated = validateViewerDesignSnapshot(snapshot);
  return { ...validated, snapshotId: getViewerSnapshotId(validated) };
}
