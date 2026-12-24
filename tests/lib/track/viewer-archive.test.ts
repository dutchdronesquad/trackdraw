import { describe, expect, it, vi } from "vitest";
import { createDefaultDesign } from "@/lib/track/design";
import {
  createCatalogShapeDraft,
  MULTIGP_HURDLE_ELEMENT_ID,
  TRACKDRAW_GATE_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import { buildViewerArchive } from "@/lib/export/viewer-archive";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import {
  readViewerArchive,
  createViewerArchiveWithCurrentAssets,
} from "@trackdraw/schema/snapshot/archive";
import { viewerSnapshotFromApi } from "@trackdraw/schema/snapshot/api";
import { toApiViewerSnapshotPackage } from "@/lib/server/api-projects";
import { VIEWER_SNAPSHOT_SCHEMA } from "@trackdraw/schema/snapshot/types";
import { OBSTACLE_ASSETS_URL } from "@trackdraw/schema/assets/asset-url";
import {
  RENDERER_CAPABILITIES,
  RENDERER_VERSION,
  isViewerCompatible,
} from "@trackdraw/viewer/snapshot/version";
import type { LadderShape, TrackDesign } from "@/lib/types";
import type { StoredProject } from "@/lib/server/projects";

vi.mock("@tanstack/react-start/server-only", () => ({}));

function designFixture() {
  const design = createDefaultDesign();
  const shapes = (
    [MULTIGP_HURDLE_ELEMENT_ID, TRACKDRAW_GATE_ELEMENT_ID] as const
  ).map((elementId, i) => ({
    ...createCatalogShapeDraft(elementId, {
      x: i * 10,
      y: 10,
      includeCatalogMetadata: true,
    }),
    id: `shape-${i}`,
  }));
  return {
    ...design,
    shapeOrder: shapes.map((s) => s.id),
    shapeById: Object.fromEntries(shapes.map((s) => [s.id, s])),
  };
}

// A minimal WebP fixture keeps export tests independent of third-party artwork.
const texture = new Uint8Array(
  Buffer.from(
    "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",
    "base64"
  )
);

describe("viewer course export integration", () => {
  it.each([1, 2])(
    "preserves a suspended %i-gate ladder and frame thickness in snapshots and offline archives",
    async (rungs) => {
      const ladder: LadderShape = {
        id: "ladder",
        kind: "ladder",
        x: 4,
        y: 6,
        rotation: 0,
        width: 2,
        height: 10,
        rungs,
        thick: 0.4,
        elevation: 4,
      };
      const design = {
        ...createDefaultDesign(),
        shapeOrder: [ladder.id],
        shapeById: { [ladder.id]: ladder },
      };
      const snapshot = toViewerDesignSnapshot(design);
      expect(snapshot.design.shapes).toEqual([ladder]);
      expect(snapshot.requiredViewer.capabilities).toContain(
        "shape:ladder:thickness"
      );
      const fetchAsset = vi.fn<typeof fetch>();
      const archive = readViewerArchive(
        await buildViewerArchive(design, fetchAsset)
      );
      expect(archive.snapshot.design.shapes).toEqual([ladder]);
      expect(archive.snapshot.requiredViewer).toEqual(snapshot.requiredViewer);
      expect(fetchAsset).not.toHaveBeenCalled();
    }
  );
  it("exports a complete offline course with the actual catalog texture bytes", async () => {
    const design = designFixture();
    const fetchAsset = vi.fn<typeof fetch>(
      async () =>
        new Response(texture, { headers: { "content-type": "image/webp" } })
    );
    const archive = readViewerArchive(
      await buildViewerArchive(design, fetchAsset)
    );
    expect(archive.snapshot.schema).toBe(VIEWER_SNAPSHOT_SCHEMA);
    expect(archive.snapshot.design.shapes).toHaveLength(2);
    expect(archive.snapshot.design).toEqual(
      toViewerDesignSnapshot(design).design
    );
    expect(archive.snapshot.snapshotId).not.toBe(
      toViewerDesignSnapshot(design).snapshotId
    );
    expect(archive.assets.size).toBe(1);
    for (const bytes of archive.assets.values()) expect(bytes).toEqual(texture);
    expect(fetchAsset).toHaveBeenCalledExactlyOnceWith(
      // The host follows the installed viewer version.
      `${OBSTACLE_ASSETS_URL}/multigp/5x10-hurdle-multigp.webp`,
      { credentials: "omit" }
    );
  });
  it("uses the same validated snapshot and assets for API and manual export", async () => {
    const design: TrackDesign = designFixture();
    design.field.ceilingHeight = 11;
    design.shapeById.lap = {
      id: "lap",
      kind: "polyline",
      closed: true,
      x: 0,
      y: 0,
      rotation: 0,
      points: [
        { x: 10, y: 10, z: 1 },
        { x: 18, y: 10, z: 2, turnRadius: 1 },
        { x: 12, y: 15, z: 1 },
      ],
      leadIn: {
        padsId: "private-pads",
        points: [
          { x: 4, y: 10, z: 0 },
          { x: 10, y: 10, z: 1 },
        ],
      },
    };
    design.shapeOrder.push("lap");
    Object.assign(design, {
      location: {
        id: "alkmaar",
        previousDimensions: { width: 99, height: 98 },
      },
    });
    const project: StoredProject = {
      id: "private-project",
      revision: 1,
      ownerUserId: "private-user",
      title: design.title,
      description: "private",
      design,
      designUpdatedAt: design.updatedAt,
      fieldWidth: null,
      fieldHeight: null,
      shapeCount: design.shapeOrder.length,
      createdAt: design.createdAt,
      updatedAt: design.updatedAt,
      archivedAt: null,
    };
    const apiSnapshot = viewerSnapshotFromApi(
      toApiViewerSnapshotPackage(project)
    );
    expect(apiSnapshot.design.field).toMatchObject({
      ceilingHeight: 11,
      venue: "alkmaar",
    });
    expect(apiSnapshot.requiredViewer.capabilities).toEqual(
      expect.arrayContaining([
        "venue:alkmaar",
        "field:ceiling",
        "shape:polyline:lead-in",
      ])
    );
    expect(
      isViewerCompatible(apiSnapshot.requiredViewer, {
        rendererVersion: RENDERER_VERSION,
        capabilities: new Set(RENDERER_CAPABILITIES),
      })
    ).toBe(true);
    const lap = apiSnapshot.design.shapes.find((s) => s.kind === "polyline")!;
    expect(lap.smooth).toBe(false);
    expect(lap.leadIn?.at(-1)).toEqual(lap.points[0]);
    expect(JSON.stringify(apiSnapshot)).not.toContain("previousDimensions");
    expect(apiSnapshot).toEqual(toViewerDesignSnapshot(design));
    expect(JSON.stringify(apiSnapshot)).not.toContain("private");
    const bytes = await createViewerArchiveWithCurrentAssets(
      apiSnapshot,
      async () => texture
    );
    expect(readViewerArchive(bytes).snapshot.design).toEqual(
      apiSnapshot.design
    );
  });
  it("fails the whole export on missing textures or unexpected content types", async () => {
    const design = designFixture();
    await expect(
      buildViewerArchive(
        design,
        vi.fn(async () => new Response(null, { status: 404 }))
      )
    ).rejects.toThrow(/Could not load/);
    await expect(
      buildViewerArchive(
        design,
        vi.fn(async () => new Response("bad"))
      )
    ).rejects.toThrow(/Could not load/);
  });
});
