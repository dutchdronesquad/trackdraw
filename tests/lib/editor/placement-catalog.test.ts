import { describe, expect, it } from "vitest";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import {
  trackElementCatalog,
  MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID,
  RACEGOW_GATE_ELEMENT_ID,
} from "@/lib/track/elements/catalog";
import { createShapeForTool } from "@/lib/editor/tool-registry";
import { shapesTranslate } from "../../helpers/shapes-translate";

describe("catalog browser entries", () => {
  it("includes every current entry exactly once with its existing placement tool", () => {
    const entries = getCatalogBrowserEntries(shapesTranslate);
    expect(new Set(entries.map(({ entry }) => entry.id)).size).toBe(
      entries.length
    );
    expect(entries.map(({ entry }) => entry.id).sort()).toEqual(
      trackElementCatalog.map((entry) => entry.id).sort()
    );
    for (const { entry, toolId } of entries) {
      const draft = createShapeForTool(
        toolId,
        { x: 7, y: 9 },
        { activePlacementElementId: { [toolId]: entry.id } }
      );
      expect(draft).toMatchObject({ kind: entry.kind, x: 7, y: 9 });
    }
  });

  it("finds the same MultiGP gate by type, collection and search", () => {
    const byType = getCatalogBrowserEntries(shapesTranslate, {
      toolId: "gate",
    });
    const byCollection = getCatalogBrowserEntries(shapesTranslate, {
      collection: "MultiGP",
    });
    const bySearch = getCatalogBrowserEntries(shapesTranslate, {
      query: "  MULTIGP   5x5 gate ",
    });
    const findGate = (entries: typeof byType) =>
      entries.find(
        ({ entry }) => entry.id === MULTIGP_STANDARD_GATE_5X5_ELEMENT_ID
      )?.entry;
    expect(findGate(byType)).toBeDefined();
    expect(findGate(byType)).toBe(findGate(byCollection));
    expect(findGate(byType)).toBe(findGate(bySearch));
    expect(
      byCollection.every(({ collection }) => collection === "MultiGP")
    ).toBe(true);
    expect(
      getCatalogBrowserEntries(shapesTranslate, {
        collection: "MultiGP",
        toolId: "cone",
      })
    ).toEqual([]);
  });

  it("keeps RaceGOW discoverable without adding future concept entries", () => {
    const entries = getCatalogBrowserEntries(shapesTranslate, {
      query: "racegow",
    });
    expect(entries.map(({ entry }) => entry.id)).toEqual([
      RACEGOW_GATE_ELEMENT_ID,
    ]);
    expect(
      getCatalogBrowserEntries(shapesTranslate, { query: "unknown product" })
    ).toEqual([]);
  });
});
