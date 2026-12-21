// @vitest-environment happy-dom
import {
  cleanup,
  render,
  screen,
  fireEvent,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RouteSuggestionProvider } from "@/components/editor/RouteSuggestion";
import { SuggestedRoute } from "@/components/canvas/editor/SuggestedRoute";
import Inspector from "@/components/inspector/Inspector";
import { TooltipProvider } from "@/components/AppTooltip";
import { useEditor } from "@/store/editor";
import * as engine from "@/lib/track/generated-route";
import {
  normalizeDesign,
  parseDesign,
  serializeDesign,
} from "@/lib/track/design";
import {
  resetEditorStore,
  gateDraft,
  polylineDraft,
  coneDraft,
  expectPastStatesCount,
} from "../../helpers/editor-store";
import { toast } from "sonner";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/components/inspector/ElevationChart", () => ({
  default: () => null,
}));
vi.mock("@/components/editor/SaveAsPresetDialog", () => ({
  SaveAsPresetDialog: () => null,
}));
beforeEach(() => {
  resetEditorStore();
  vi.useRealTimers();
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      matches: false,
    })
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const design = () => useEditor.getState().track.design;
function Studio() {
  const current = useEditor((s) => s.track.design);
  return (
    <TooltipProvider>
      <RouteSuggestionProvider
        design={current}
        showMap={vi.fn()}
        review={vi.fn()}
      >
        <Inspector mobileInline />
        <SuggestedRoute transform={{ x: 0, y: 0, scale: 1 }} />
      </RouteSuggestionProvider>
    </TooltipProvider>
  );
}
function setup() {
  const editor = useEditor.getState();
  editor.addShapes([
    gateDraft({ x: 1, name: "Entry" }),
    gateDraft({ x: 9, name: "Middle" }),
    gateDraft({ x: 16, name: "Exit" }),
    coneDraft({ name: "Decoration" }),
  ]);
  editor.clearHistory();
  render(<Studio />);
  return design();
}
const suggest = () =>
  fireEvent.click(screen.getByRole("button", { name: "Suggest a new route" }));
const accept = () =>
  fireEvent.click(screen.getByRole("button", { name: /Use route/ }));
const points = () =>
  document.querySelector("polyline[stroke-dasharray]")?.getAttribute("points");

it("only generates on request and keeps preview edits out of the design and history", () => {
  const generate = vi.spyOn(engine, "generateRaceLineDraft");
  const before = setup();
  fireEvent.click(screen.getByRole("tab", { name: "Layout" }));
  expect(screen.queryByRole("button", { name: /Review Preflight/ })).toBeNull();
  expect(generate).not.toHaveBeenCalled();
  suggest();
  expect(screen.getByText("Skipped")).toBeTruthy();
  expect(screen.getByText("Decoration")).toBeTruthy();
  const initial = points();
  expect(initial).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Flip direction for 2/ }));
  const flipped = points();
  expect(flipped).not.toEqual(initial);
  fireEvent.keyDown(screen.getByRole("button", { name: /Reorder 2/ }), {
    key: "ArrowDown",
  });
  expect(points()).not.toEqual(flipped);
  expect(generate).toHaveBeenCalledTimes(3);
  expect(design()).toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(points()).toBeUndefined();
  expect(design()).toBe(before);
  expectPastStatesCount(0);
});

it("replaces only the selected manual line and restores its exact geometry with one undo", () => {
  const editor = useEditor.getState();
  const [other, id] = editor.addShapes([
    polylineDraft({ meta: { generatedRoute: true } }),
    polylineDraft({ name: "Lap", closed: true, meta: { custom: true } }),
  ]);
  editor.setSelection([id]);
  const before = setup();
  suggest();
  accept();
  const after = design();
  expect(after.shapeOrder).toEqual(before.shapeOrder);
  expect(after.shapeById[other]).toEqual(before.shapeById[other]);
  expect(after.shapeById[id]).toMatchObject({
    name: "Lap",
    closed: false,
    meta: { custom: true, generatedRoute: true },
  });
  const line = after.shapeById[id];
  if (line.kind !== "polyline") throw new Error("Missing race line");
  expect(
    parseDesign(JSON.parse(JSON.stringify(serializeDesign(after))))?.shapeById[
      id
    ]
  ).toMatchObject({
    points: line.points,
  });
  expectPastStatesCount(1);
  act(() => useEditor.temporal.getState().undo());
  expect(design().shapeById).toEqual(normalizeDesign(before).shapeById);
  act(() => useEditor.temporal.getState().redo());
  expect(design().shapeById).toEqual(normalizeDesign(after).shapeById);
});
it("adds and selects the first line only on acceptance", () => {
  const before = setup();
  fireEvent.click(screen.getByRole("tab", { name: "Layout" }));
  suggest();
  expect(design()).toBe(before);
  accept();
  expect(design().shapeOrder).toHaveLength(before.shapeOrder.length + 1);
  expect(
    design().shapeById[useEditor.getState().session.selection[0]].kind
  ).toBe("polyline");
  expect(toast.success).toHaveBeenCalledWith("Race line generated.");
  expectPastStatesCount(1);
});
it("invalidates stale suggestions after a design change", () => {
  const before = setup();
  fireEvent.click(screen.getByRole("tab", { name: "Layout" }));
  suggest();
  act(() => useEditor.getState().updateShape(before.shapeOrder[0], { x: 6 }));
  expect(points()).toBeUndefined();
  expectPastStatesCount(1);
});
it("respects locked lines", () => {
  const editor = useEditor.getState();
  const id = editor.addShape(polylineDraft({ locked: true }));
  editor.setSelection([id]);
  setup();
  expect(
    screen
      .getByRole("button", { name: "Suggest a new route" })
      .hasAttribute("disabled")
  ).toBe(true);
});
