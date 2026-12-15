import { describe, expect, it } from "vitest";
import { getTunnelOpenings } from "@trackdraw/schema/geometry/tunnel";
import { buildCatalogTypePatch } from "@/lib/editor/catalog-type-patch";
import { createShapeForTool } from "@/lib/editor/tool-registry";
import { designToSvg } from "@/lib/export/exportSvg";
import { getRequiredInventoryCounts } from "@/lib/planning/inventory";
import { buildSetupPlan } from "@/lib/planning/setup-estimate";
import {
  createDefaultDesign,
  normalizeShape,
  parseDesign,
  serializeDesign,
} from "@/lib/track/design";
import {
  createCatalogShapeDraft,
  getTrackElementCatalogIdentity,
  TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID,
  TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID,
  TINY_WHOOP_TUNNEL_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import { getTrackItemAdapterForShape } from "@/lib/track/items/registry";
import { getTunnel2DShape } from "@/lib/track/shape2d";
import { getTunnelProfilePatch, getTunnelSizeLabel } from "@/lib/track/tunnel";
import { createTunnelGeometry } from "@/lib/track/tunnel-geometry";
import { toViewerDesignSnapshot } from "@/lib/track/viewer-snapshot";
import type { Shape, TrackDesign, TunnelShape } from "@/lib/types";
import { shapesTranslate } from "../../helpers/shapes-translate";

function placeTunnel(
  entryId: Parameters<typeof createCatalogShapeDraft>[0],
  overrides: Partial<TunnelShape> = {}
) {
  return {
    id: entryId,
    ...createCatalogShapeDraft(entryId, {
      x: 3,
      y: 2,
      includeCatalogMetadata: true,
    }),
    ...overrides,
  } as TunnelShape;
}

function withShapes(shapes: Shape[]): TrackDesign {
  const design = createDefaultDesign();
  return {
    ...design,
    shapeOrder: shapes.map((shape) => shape.id),
    shapeById: Object.fromEntries(shapes.map((shape) => [shape.id, shape])),
  };
}

const translate = (key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key;

describe("Tiny Whoop tunnel presets", () => {
  it("starts at a 60 x 60 cm opening and 100 cm long", () => {
    const tunnel = placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID);
    expect(tunnel).toMatchObject({
      kind: "tunnel",
      profile: "rectangle",
      width: 0.6,
      height: 0.6,
      length: 1,
    });
    expect(placeTunnel(TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID).profile).toBe(
      "round"
    );
    expect(placeTunnel(TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID).profile).toBe(
      "hexagon"
    );
  });

  it("places from the catalog with its preset identity", () => {
    const draft = createShapeForTool(
      "tunnel",
      { x: 1, y: 1 },
      {
        activePlacementElementId: {
          tunnel: TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID,
        },
      }
    );
    expect(draft).toMatchObject({ kind: "tunnel", profile: "round" });
    expect(getTrackElementCatalogIdentity(draft?.meta)?.elementId).toBe(
      TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID
    );
  });

  it("switches presets without leaving the old profile behind", () => {
    const tunnel = placeTunnel(TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID);
    const patch = buildCatalogTypePatch(tunnel, TINY_WHOOP_TUNNEL_ELEMENT_ID);
    expect({ ...tunnel, ...patch }).toMatchObject({
      profile: "rectangle",
      width: 0.6,
      height: 0.6,
      length: 1,
    });
  });
});

describe("tunnel dimensions", () => {
  it("edits width, height and length independently", () => {
    const tunnel = normalizeShape(
      placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID, {
        width: 0.8,
        height: 0.5,
        length: 1.4,
      })
    ) as TunnelShape;
    expect(tunnel).toMatchObject({ width: 0.8, height: 0.5, length: 1.4 });

    const ppm = 100;
    const footprint = getTunnel2DShape(tunnel, ppm);
    expect(footprint.width).toBeCloseTo(84);
    expect(footprint.length).toBeCloseTo(140);
  });

  it("keeps round and hexagonal sections regular", () => {
    const round = placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID, {
      width: 0.7,
      height: 0.4,
    });
    expect(getTunnelProfilePatch(round, "round")).toMatchObject({
      profile: "round",
      width: 0.7,
      height: 0.7,
      length: 1,
    });
    expect(
      normalizeShape({ ...round, profile: "hexagon" }) as TunnelShape
    ).toMatchObject({ width: 0.7, height: 0.7 });
    expect(
      normalizeShape({
        ...round,
        profile: "oval" as TunnelShape["profile"],
      })
    ).toMatchObject({ profile: "rectangle", height: 0.4 });
  });

  it("moves both openings when rotated or resized", () => {
    const tunnel = placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID, {
      rotation: 90,
      length: 2,
    });
    expect(getTunnelOpenings(tunnel)).toMatchObject({
      entry: { x: 2, y: 2 },
      exit: { x: 4, y: 2 },
    });
    const swapped = getTunnelOpenings({ ...tunnel, rotation: 270 });
    expect(swapped.entry).toEqual({ x: 4, y: 2 });
    expect(swapped.exit).toEqual({ x: 2, y: 2 });

    const geometry = createTunnelGeometry(tunnel);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.max.z - geometry.boundingBox!.min.z).toBe(2);
    geometry.dispose();
  });

  it("routes through the opening along the travel axis", () => {
    const tunnel = placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID);
    const route = getTrackItemAdapterForShape(tunnel).generatedRoute;
    expect(route?.traversal).toBe("through");
    expect(route?.getHeadingDeg?.(tunnel)).toBe(270);
    expect(route?.getHeadingDeg?.({ ...tunnel, rotation: 180 })).toBe(450);
  });
});

describe("tunnel labels, inventory and Race Pack", () => {
  it("names the opening in the profile's terms and the length", () => {
    const label = (id: Parameters<typeof placeTunnel>[0]) =>
      getTunnelSizeLabel(placeTunnel(id), "metric", shapesTranslate).text;
    expect(label(TINY_WHOOP_TUNNEL_ELEMENT_ID)).toBe("0.6 m × 0.6 m · 1 m");
    expect(label(TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID)).toBe("Ø 0.6 m · 1 m");
    expect(label(TINY_WHOOP_HEXAGON_TUNNEL_ELEMENT_ID)).toBe(
      "0.6 m flats · 1 m"
    );
  });

  it("counts one tunnel once in the inventory", () => {
    const design = withShapes([placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID)]);
    expect(getRequiredInventoryCounts(design).tunnel).toBe(1);
  });

  it("gives the setup crew the same size as the editor", () => {
    const design = withShapes([placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID)]);
    const plan = buildSetupPlan(design, translate, shapesTranslate);
    const step = plan.steps.find((item) => item.stepType === "item");
    expect(step).toMatchObject({ sizeLabel: "0.6 m × 0.6 m · 1 m" });
  });
});

describe("tunnel persistence and sharing", () => {
  it("survives a JSON round-trip and requires viewer support", () => {
    const shapes = [
      placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID, { length: 1.2 }),
      placeTunnel(TINY_WHOOP_ROUND_TUNNEL_ELEMENT_ID),
    ];
    const design = withShapes(shapes);
    const reopened = parseDesign(
      JSON.parse(JSON.stringify(serializeDesign(design)))
    );
    for (const shape of shapes) {
      expect(reopened?.shapeById[shape.id]).toMatchObject({
        kind: "tunnel",
        profile: shape.profile,
        width: shape.width,
        height: shape.height,
        length: shape.length,
      });
    }

    const snapshot = toViewerDesignSnapshot(design);
    expect(snapshot.requiredViewer.capabilities).toEqual(
      expect.arrayContaining(["shape:tunnel", "catalog:tiny whoop"])
    );
    expect(snapshot.design.shapes[0]).toMatchObject({
      kind: "tunnel",
      profile: "rectangle",
      length: 1.2,
    });
  });

  it("exports the footprint to SVG", () => {
    const svg = designToSvg(
      withShapes([placeTunnel(TINY_WHOOP_TUNNEL_ELEMENT_ID)])
    );
    expect(svg).toContain('stroke-dasharray="4 4"');
    expect(svg).toContain("#65a30d");
  });
});
