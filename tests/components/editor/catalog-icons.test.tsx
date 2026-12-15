// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  CatalogTileIcon,
  getCatalogEntryIconId,
  getCatalogIconColor,
} from "@/components/editor/catalog-icons";
import {
  TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID,
  TINY_WHOOP_HOOP_ELEMENT_ID,
  TINY_WHOOP_SQUARE_GATE_ELEMENT_ID,
  trackElementCatalog,
  trackElementIconIds,
} from "@/lib/track/elements/catalog";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";

afterEach(cleanup);

describe("catalog tile icons", () => {
  it("gives every catalog entry a known icon", () => {
    for (const entry of trackElementCatalog) {
      expect(trackElementIconIds).toContain(entry.render2d?.icon);
    }
  });

  it("uses every icon in the catalog", () => {
    const used = new Set(trackElementCatalog.map((e) => e.render2d?.icon));
    expect([...used].sort()).toEqual([...trackElementIconIds].sort());
  });

  it("tells the Tiny Whoop frame gates apart", () => {
    const icons = [
      TINY_WHOOP_SQUARE_GATE_ELEMENT_ID,
      TINY_WHOOP_HOOP_ELEMENT_ID,
      TINY_WHOOP_HEXAGON_GATE_ELEMENT_ID,
    ].map(
      (id) =>
        trackElementCatalog.find((entry) => entry.id === id)?.render2d?.icon
    );
    expect(new Set(icons).size).toBe(3);
  });

  it("colours a tile by its element type", () => {
    expect(getCatalogIconColor("gate-hoop")).toBe(getCatalogIconColor("gate"));
    expect(getCatalogIconColor("tower")).not.toBe(getCatalogIconColor("gate"));
  });

  it("renders a glyph for every icon", () => {
    for (const icon of trackElementIconIds) {
      const { container } = render(<CatalogTileIcon icon={icon} />);
      expect(container.querySelectorAll("g path").length).toBeGreaterThan(0);
      cleanup();
    }
  });

  it("resolves browser entries to their own icon", () => {
    for (const item of getCatalogBrowserEntries((key) => key)) {
      expect(getCatalogEntryIconId(item)).toBe(item.entry.render2d?.icon);
    }
  });
});
