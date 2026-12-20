import { it, expect } from "vitest";
import {
  alignDraftPoint,
  draftRadius,
  finishDraft,
} from "@/lib/canvas/race-line-drawing";
it.each([false, true])(
  "measures radius drag thresholds in screen pixels (touch %s)",
  (touch) => {
    const threshold = touch ? 8 : 4;
    expect(draftRadius(threshold - 0.1, 20, touch)).toBeUndefined();
    expect(draftRadius(threshold, 20, touch)).toBe(0.5);
    expect(draftRadius(40, 20, touch)).toBe(2);
    expect(draftRadius(40, 10, touch)).toBe(4);
  }
);
it("aligns within six screen pixels and inherits height without forcing a snap", () => {
  const last = { x: 1.75, y: 2, z: 4.6 },
    raw = { x: 2, y: 5.7 };
  expect(alignDraftPoint(raw, { x: 2, y: 6 }, last, 24, true)).toEqual({
    x: 1.75,
    y: 6,
    z: 4.6,
    alignX: true,
    alignY: false,
  });
  expect(alignDraftPoint(raw, raw, last, 25, true).alignX).toBe(false);
  expect(alignDraftPoint(raw, raw, last, 24, false)).toEqual({
    ...raw,
    z: 4.6,
    alignX: false,
    alignY: false,
  });
});
it("keeps the previous bend, dropping only the pending radius on an open finish", () => {
  const path = [
    { x: 0, y: 0 },
    { x: 1, y: 0, turnRadius: 2 },
    { x: 3, y: 3, turnRadius: 1 },
  ];
  const open = finishDraft(path, false);
  expect(open[1]).toBe(path[1]);
  expect(open[2]).toEqual({ x: 3, y: 3 });
  expect(finishDraft(path, true)).toBe(path);
  expect(path[2].turnRadius).toBe(1);
});
