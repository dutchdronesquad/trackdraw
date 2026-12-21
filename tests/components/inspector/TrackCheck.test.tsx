// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  act,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  TrackCheckProvider,
  useTrackCheck,
} from "@/components/editor/TrackCheck";
import {
  CheckStrip,
  TrackCheckPanel,
} from "@/components/inspector/TrackCheckPanel";
import { useEditor } from "@/store/editor";
import * as checks from "@/lib/track/track-check";
import {
  flagDraft,
  gateDraft,
  polylineDraft,
  resetEditorStore,
} from "../../helpers/editor-store";
import { parseDesign, serializeDesign } from "@/lib/track/design";
import { getObstacleNumberMap } from "@/lib/track/obstacleNumbering";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function setup() {
  const editor = resetEditorStore();
  vi.useRealTimers();
  const line = editor.addShape(
    polylineDraft({
      points: [
        { x: 1, y: 0 },
        { x: 1, y: 5 },
      ],
    })
  );
  editor.addShape(gateDraft({ x: 1, y: 2, name: "Start" }));
  const close = editor.addShape(flagDraft({ x: 1.3, y: 1, name: "Corner" }));
  const far = editor.addShape(flagDraft({ x: 9, y: 2, name: "Decoration" }));
  const design = useEditor.getState().track.design;
  return { editor, line, close, far, design };
}
function Review() {
  const check = useTrackCheck()!;
  return check.current ? <CheckStrip /> : <TrackCheckPanel />;
}
function open() {
  const ref = { current: null };
  render(
    <TrackCheckProvider
      enabled
      mobile={false}
      setSheet={vi.fn()}
      canvas={ref}
      preview={ref}
    >
      <Review />
    </TrackCheckProvider>
  );
}
it("keeps a direction change and a close flag separate from an unnumbered flag", () => {
  const { design, line, far } = setup();
  const path = design.shapeById[line];
  if (path.kind !== "polyline") throw new Error();
  const reversed = { ...path, points: [...path.points].reverse() };
  const report = checks.trackCheck(design, 0.75, new Map([[line, reversed]]));
  expect(report.issues.some((i) => i.passage === "direction")).toBe(true);
  expect(report.issues.some((i) => i.target?.id === far)).toBe(false);
  expect(checks.trackCheck(design, 0.75).issues.map((i) => i.passage)).toEqual([
    "close",
  ]);
});
it("persists an exception, restores it, and still checks physical clearance", async () => {
  const { editor, far } = setup();
  open();
  fireEvent.click(await screen.findByRole("button", { name: /Is Decoration/ }));
  expect(useEditor.getState().session.selection).toEqual([far]);
  fireEvent.click(screen.getByRole("button", { name: "Not on route" }));
  await screen.findByText("Resolved");
  const saved = parseDesign(
    serializeDesign(useEditor.getState().track.design)
  )!;
  expect(saved.shapeById[far].meta?.notOnRoute).toBe(true);
  act(() => editor.updateShape(far, { x: 1.2 }));
  const moved = useEditor.getState().track.design;
  expect(getObstacleNumberMap(moved).has(far)).toBe(false);
  expect(
    checks.trackCheck(moved, 0.75).issues.some((i) => i.target?.id === far)
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "All checks" }));
  fireEvent.click(await screen.findByRole("button", { name: /Restore/ }));
  expect(
    useEditor.getState().track.design.shapeById[far].meta?.notOnRoute
  ).toBeUndefined();
});
it("debounces committed edits and skips selection and live movement", async () => {
  const { editor, close } = setup();
  const run = vi.spyOn(checks, "trackCheck");
  open();
  await screen.findByRole("button", { name: /Too close/ });
  run.mockClear();
  act(() => {
    for (let i = 0; i < 20; i++) {
      editor.setSelection([close]);
      editor.setLiveShapePatch(close, { x: i });
    }
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 220));
  });
  expect(run).not.toHaveBeenCalled();
  act(() => {
    for (let i = 0; i < 20; i++) editor.updateShape(close, { x: i });
  });
  await screen.findByText("All clear");
  expect(run).toHaveBeenCalledOnce();
});

it("navigates back to the same filter after fixing clearance and undoing", async () => {
  const { close } = setup();
  open();
  fireEvent.click(await screen.findByRole("button", { name: "Race Line 1" }));
  fireEvent.click(screen.getByRole("button", { name: /Too close/ }));
  expect(useEditor.getState().session.selection).toEqual([close]);
  fireEvent.click(screen.getByRole("button", { name: "Give room" }));
  await screen.findByText("Resolved");
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await screen.findByRole("button", { name: "Give room" });
  fireEvent.keyDown(window, { key: "Escape" });
  expect(
    screen
      .getByRole("button", { name: "Race Line 1" })
      .getAttribute("aria-pressed")
  ).toBe("true");
  expect(screen.queryByText("To confirm")).toBeNull();
});
it("counts a missing route only once even with timing and identifies each duplicate marker", () => {
  const editor = resetEditorStore();
  const meta = { timing: { role: "start_finish" } };
  editor.addShape(gateDraft({ meta }));
  editor.addShape(gateDraft({ meta }));
  const { issues } = checks.trackCheck(useEditor.getState().track.design, 0.75);
  expect(issues.filter((i) => i.issue?.type === "missing-route")).toHaveLength(
    1
  );
  expect(issues.filter((i) => i.category === "timing")).toHaveLength(2);
  expect(new Set(issues.map((i) => i.id)).size).toBe(3);
});
