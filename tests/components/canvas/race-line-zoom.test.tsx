// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  PolylineShapeContent,
  RaceLineZoom,
} from "@/components/canvas/renderers/polyline-shape";
import { polylineDraft } from "../../helpers/editor-store";

vi.mock("@/components/canvas/renderers/HeightRaceLine", () => ({
  HeightRaceLine: () => null,
}));
vi.mock("react-konva", () => ({
  Group: ({
    scaleX,
    scaleY,
    children,
  }: {
    scaleX: number;
    scaleY: number;
    children: ReactNode;
  }) => (
    <div data-x={scaleX} data-y={scaleY}>
      {children}
    </div>
  ),
  Circle: ({ radius }: { radius: number }) => <span data-radius={radius} />,
  Rect: () => null,
  Line: ({ onMouseMove }: { onMouseMove?: (event: unknown) => void }) =>
    onMouseMove ? (
      <button
        onMouseMove={() =>
          onMouseMove({
            evt: { buttons: 0 },
            target: {
              getStage: () => ({
                getRelativePointerPosition: () => ({ x: 40, y: 0 }),
                scaleX: () => 1,
              }),
            },
          })
        }
      >
        Line
      </button>
    ) : null,
}));
afterEach(cleanup);
it("keeps the insertion plus, waypoint hits and dots at screen size across zoom changes", () => {
  const line = (
    <PolylineShapeContent
      path={{ ...polylineDraft(), id: "line" }}
      allowInteraction
      designPpm={20}
      dragSnapRef={{ current: false }}
      effectiveVertexSel={null}
      hoveredWaypoint={null}
      isMobile={false}
      isSelected={false}
      snapEnabled={false}
      selectedSegmentIndex={null}
      selectedSegmentPoint={null}
      resolveWaypointDragPosition={(p) => p}
      setSelection={vi.fn()}
      setDragSnapPreview={vi.fn()}
      setSegmentSelection={vi.fn()}
      setVertexSel={vi.fn()}
      setPolylinePoints={vi.fn()}
    />
  );
  const view = (scale: number) => (
    <RaceLineZoom.Provider value={scale}>{line}</RaceLineZoom.Provider>
  );
  const { container, getByRole, rerender } = render(view(1));
  fireEvent.mouseMove(getByRole("button"));
  for (const scale of [0.55, 3.04, 5]) {
    rerender(view(scale));
    const circles = Array.from(
      container.querySelectorAll<HTMLElement>("[data-radius]")
    );
    for (const axis of ["x", "y"]) {
      const radii = circles.map(
        (c) =>
          Number(c.dataset.radius) *
          Number(c.parentElement?.dataset[axis]) *
          scale
      );
      expect(
        radii.map((r) => Math.round(r * 100) / 100).sort((a, b) => a - b)
      ).toEqual([4, 4, 9, 11, 11]);
    }
  }
});
