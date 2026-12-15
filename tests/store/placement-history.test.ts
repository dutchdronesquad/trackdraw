import { afterEach, describe, expect, it } from "vitest";
import {
  sanitizePlacementHistory,
  usePlacementHistory,
} from "@/store/placement-history";
import { trackElementCatalog } from "@/lib/track/elements/catalog";

afterEach(() => usePlacementHistory.setState({ recent: [] }));
describe("recent placement preferences", () => {
  it("keeps five unique identities with the latest choice first", () => {
    const ids = trackElementCatalog.slice(0, 7).map((entry) => entry.id);
    for (const id of ids) usePlacementHistory.getState().remember(id);
    expect(usePlacementHistory.getState().recent).toEqual(
      ids.slice(2).reverse()
    );
    usePlacementHistory.getState().remember(ids[3]);
    expect(usePlacementHistory.getState().recent).toEqual([
      ids[3],
      ids[6],
      ids[5],
      ids[4],
      ids[2],
    ]);
  });
  it("rejects obsolete or malformed persisted preferences", () => {
    const id = trackElementCatalog[0].id;
    expect(
      sanitizePlacementHistory([id, "future-tunnel", null, {}, id])
    ).toEqual([id]);
    expect(sanitizePlacementHistory({ recent: [id] })).toEqual([]);
  });
});
