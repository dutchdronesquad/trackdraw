import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
import { passageBadges } from "@/lib/track/passage-labels";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import { publicTeamSnapshot } from "@/lib/track/public-snapshot";
import { trackCheck } from "@/lib/track/track-check";
import { designToSvg } from "@/lib/export/exportSvg";
import { afterEach, expect, it, vi } from "vitest";
import {
  createDefaultDesign,
  parseDesign,
  serializeDesign,
  serializeDesignForShare,
} from "@/lib/track/design";
import {
  attachPassage,
  passageTarget,
  resolvePassage,
  previewPassages,
  openings,
} from "@/lib/track/passages";
import { smoothPolylinePointSegments } from "@/lib/track/geometry";
import { fitRaceLine } from "@/lib/track/flow-fit";
import { reverseFlow } from "@/lib/track/flow-segment";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import type { PolylineShape } from "@/lib/types";
import { useEditor } from "@/store/editor";
import {
  gateDraft,
  ladderDraft,
  polylineDraft,
  flagDraft,
  resetEditorStore,
} from "../../helpers/editor-store";

afterEach(() => vi.useRealTimers());
const gate = {
  ...gateDraft({ x: 0, y: 0, width: 2, height: 2, rotation: 0 }),
  id: "gate",
};
const a = { x: -3, y: -5, z: 0 },
  b = { x: 2, y: 6, z: 0 };
const ladder = {
  ...ladderDraft({ x: 0, y: 0, height: 4.5, rungs: 3, elevation: 1 }),
  id: "ladder",
};
const visit = attachPassage({ x: 0, y: 0, z: 4.4 }, ladder, a, b);

it("uses the rotated footprint and approaches a gate along its normal", () => {
  expect(passageTarget({ x: 1.55, y: 0 }, [gate])).toBe(gate);
  expect(
    passageTarget({ x: 1.55, y: 0 }, [{ ...gate, rotation: 90 }])
  ).toBeUndefined();
  const p = attachPassage({ x: 0.9, y: 0.2 }, gate, a, b);
  expect(p).toMatchObject({ x: 0, y: 0, z: 1 - POLYLINE_3D_HEIGHT_OFFSET });
  const [incoming, outgoing] = smoothPolylinePointSegments([a, p, b]);
  expect(incoming.at(-2)!.x).toBeCloseTo(0);
  expect(incoming.at(-2)!.y).toBeLessThan(0);
  expect(outgoing[1].x).toBeCloseTo(0);
  expect(outgoing[1].y).toBeGreaterThan(0);
  expect(reverseFlow([a, p, b])[1].passage?.reverse).toBe(true);
  expect(
    resolvePassage(
      { ...p, passage: { ...p.passage!, mode: "over", clearance: 1 } },
      gate
    ).z
  ).toBeCloseTo(3 - POLYLINE_3D_HEIGHT_OFFSET);
});

it("passes a horizontal dive gate vertically and keeps the selected flag side", () => {
  const dive = {
    kind: "divegate",
    id: "d",
    width: 2,
    x: 0,
    y: 0,
    rotation: 0,
    elevation: 4,
  } as const;
  const p = attachPassage({ x: 0, y: 0 }, dive, { ...a, z: 6 }, b);
  const [row] = smoothPolylinePointSegments([{ ...a, z: 6 }, p, b]);
  expect(row.at(-2)!.z).toBeGreaterThan(4 - POLYLINE_3D_HEIGHT_OFFSET);
  expect(row.at(-2)!.x).toBeCloseTo(0);
  expect(row.at(-2)!.y).toBeCloseTo(0);
  const flag = { ...flagDraft(), id: "flag", x: 0, y: 0 };
  const around = attachPassage(
    { x: 0, y: -0.2 },
    flag,
    { x: -1, y: 0 },
    { x: 1, y: 0 }
  );
  expect(around.passage?.mode).toBe("left");
  expect(around.y).toBeCloseTo(-1);
  expect(
    resolvePassage(
      { ...around, passage: { ...around.passage!, mode: "right", radius: 2 } },
      flag
    ).y
  ).toBeCloseTo(2);
  expect(reverseFlow([a, around, b])[1].passage?.mode).toBe("right");
});

it("keeps a per-visit gap from the lower edge when the stack changes", () => {
  expect(visit.passage).toMatchObject({
    mode: "opening",
    level: 2,
    aboveSill: 0.3,
  });
  expect(visit.z! + POLYLINE_3D_HEIGHT_OFFSET).toBeCloseTo(4.3);
  const taller = { ...ladder, height: 6, elevation: 2 };
  const raised = resolvePassage(
    {
      ...visit,
      passage: { ...visit.passage!, mode: "opening", level: 2, aboveSill: 0.5 },
    },
    taller
  );
  expect(raised.z! + POLYLINE_3D_HEIGHT_OFFSET).toBeCloseTo(
    openings(taller)[2].bottom + 0.5
  );
  const missing = resolvePassage(raised, { ...taller, rungs: 2 });
  expect(missing.passage).toBeUndefined();
  expect(missing.z).toBe(raised.z);
});

it("keeps two visits independent through preview, move, detach, undo, persistence and deletion", () => {
  const editor = resetEditorStore();
  const line: PolylineShape = {
    ...polylineDraft({
      points: [
        a,
        visit,
        b,
        attachPassage({ x: 0, y: 0, z: 2.5 }, ladder, b, a),
        a,
      ],
    }),
    id: "line",
  };
  editor.replaceDesign({
    ...createDefaultDesign(),
    shapeOrder: ["ladder", "line"],
    shapeById: { ladder, line },
  });
  const design = () => useEditor.getState().track.design;
  const current = () => design().shapeById.line as PolylineShape;
  const preview = previewPassages(current(), design().shapeById, {
    ladder: { x: 7 },
  });
  expect(preview.points[1].x).toBe(7);
  expect(current().points[1].x).toBe(0);
  editor.updateShape("ladder", { x: 5, rotation: 90 });
  expect(design().shapeOrder).toHaveLength(2);
  expect(current().points[1].passage?.heading).toBeCloseTo(Math.PI);
  expect(current().points[3].x).toBe(5);

  const snapshot = current().points;
  for (const serialize of [serializeDesign, serializeDesignForShare]) {
    const restored = parseDesign(
      JSON.parse(JSON.stringify(serialize(design())))
    )!;
    expect((restored.shapeById.line as PolylineShape).points).toEqual(snapshot);
  }
  vi.advanceTimersByTime(20);
  editor.updatePolylinePoint("line", 1, { z: 2.3 });
  expect(current().points[1].z).toBe(2.3);
  expect(current().points[1].passage).toBeUndefined();
  expect(current().points[3].passage).toBeDefined();
  useEditor.temporal.getState().undo();
  expect(current().points).toEqual(snapshot);
  vi.advanceTimersByTime(20);
  editor.removeShapes(["ladder"]);
  expect(current().points[1].x).toBe(5);
  expect(current().points[3].passage).toBeUndefined();
  expect(current().points[1].passage).toBeUndefined();
  useEditor.temporal.getState().undo();
  expect(current().points).toEqual(snapshot);
});

it("keeps an unlinked old point free and drops a missing reference without moving it", () => {
  const line = { ...polylineDraft({ points: [a, visit, b] }), id: "route" };
  const restored = parseDesign({
    ...createDefaultDesign(),
    shapeOrder: ["route"],
    shapeById: { route: line },
  })!;
  const points = (restored.shapeById.route as PolylineShape).points;
  expect(points[1].passage).toBeUndefined();
  expect(points[1].z).toBe(visit.z);
  expect(points[0]).toEqual(a);
});

it.each([1, -1])(
  "keeps the fitted slope across a ladder opening (direction %i)",
  (direction) => {
    const middle = attachPassage({ x: 0, y: 0, z: 3 }, ladder, a, b);
    const z = middle.z!;
    const points = [
      { ...a, z: z - direction },
      middle,
      { ...b, z: z + direction },
    ];
    const [incoming, outgoing] = smoothPolylinePointSegments(points);
    const [freeIn, freeOut] = smoothPolylinePointSegments([
      points[0],
      { ...middle, passage: undefined },
      points[2],
    ]);
    const before = incoming.at(-2)!,
      after = outgoing[1];
    expect(before.x).toBeCloseTo(freeIn.at(-2)!.x);
    expect(after.x).toBeCloseTo(freeOut[1].x);
    expect((z - before.z!) * direction).toBeGreaterThan(0);
    expect((after.z! - z) * direction).toBeGreaterThan(0);
    expect(before.z).toBeCloseTo(freeIn.at(-2)!.z!);
    expect(after.z).toBeCloseTo(freeOut[1].z!);
  }
);

it("preserves the fitted spiral through two openings of the same ladder", () => {
  const lower = attachPassage({ x: 0, y: 0, z: 2.5 }, ladder, a, b);
  const points = fitRaceLine([
    { x: 12, y: 3 },
    { x: 1, y: 2.2 },
    visit,
    { x: 1.5, y: -1.4 },
    { x: 3, y: 0 },
    { x: 1.5, y: 1.6 },
    lower,
    { x: 0, y: -8 },
  ]);
  const free = points.map(({ x, y, z, flow }) => ({ x, y, z, flow }));
  const spiral = smoothPolylinePointSegments(points);
  const original = smoothPolylinePointSegments(free);
  for (const i of [2, 6]) {
    expect(spiral[i][0]).toMatchObject({
      x: ladder.x,
      y: ladder.y,
      z: points[i].z,
    });
    expect(spiral[i - 1]).toEqual(original[i - 1]);
    expect(spiral[i]).toEqual(original[i]);
  }
});

it("numbers visits independently of inventory across the map, profile and shared snapshots", () => {
  const line = {
    ...polylineDraft({
      points: [
        a,
        visit,
        b,
        attachPassage({ x: 0, y: 0, z: 1.6 }, ladder, b, a),
        a,
      ],
    }),
    id: "line",
  };
  const design = {
    ...createDefaultDesign(),
    shapeOrder: ["ladder", "line"],
    shapeById: { ladder, line },
  };
  expect([...getObstacleNumberMap(design)]).toEqual([["ladder", 1]]);
  expect(passageBadges(design)?.get("ladder")?.rows).toEqual([
    "P1 ↓ L3",
    "P2 ↑ L1",
  ]);
  expect(passageBadges(design, true)?.get("ladder")?.rows).toEqual([
    "P1 S L3",
    "P2 N L1",
  ]);
  expect(
    getRaceLineProfile(design, line).passages.map((p) => p.number)
  ).toEqual([1, 2]);
  expect(
    trackCheck(design, 0.5).items.filter((i) => i.passage === "approach")
  ).toHaveLength(0);
  const snapshot = publicTeamSnapshot(design, "published");
  expect(passageBadges(snapshot)).toEqual(passageBadges(design));
  expect(designToSvg(snapshot)).toContain("P2 ↑ L1");
  expect(
    designToSvg(snapshot, "light", { includeObstacleNumbers: false })
  ).not.toContain("P2 ↑ L1");
  const flipped = { ...visit, passage: { ...visit.passage!, reverse: true } };
  const changed = { ...line, points: [a, flipped, b] };
  expect(
    trackCheck({ ...design, shapeById: { ladder, line: changed } }, 0.5).items
  ).toContainEqual(
    expect.objectContaining({ passage: "approach", waypoint: 1 })
  );
});

it("keeps a tower opening independent of an orthogonal cube entry and exit", () => {
  const tower = { ...gate, kind: "tower" as const, id: "tower", levels: 3 };
  const entry = { ...gate, id: "entry", y: 6 };
  const exit = { ...gate, id: "exit", x: 2, y: 8, rotation: -90 };
  const middle = { x: 0, y: 8, z: 1 };
  const line = {
    ...polylineDraft({
      points: [
        a,
        attachPassage({ x: 0, y: 0, z: 4.7 }, tower, a, entry),
        attachPassage(entry, entry, tower, middle),
        middle,
        attachPassage(exit, exit, middle, { x: 6, y: 8 }),
      ],
    }),
    id: "line",
  };
  const design = {
    ...createDefaultDesign(),
    shapeOrder: ["tower", "entry", "exit", "line"],
    shapeById: { tower, entry, exit, line },
  };
  expect([...passageBadges(design)!.values()].flatMap((b) => b.rows)).toEqual([
    "P1 ↓ L3",
    "P2 ↓",
    "P3 →",
  ]);
  expect(line.points[3]).toBe(middle);
});
