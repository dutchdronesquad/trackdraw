// @vitest-environment happy-dom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PolylineElevationHandles3D } from "@/components/canvas/editor/edit-scene-content";
import type { PolylineShape } from "@/lib/types";

vi.mock("@/store/editor", () => ({ useEditor: () => null }));
vi.mock("@/components/canvas/preview3d/items/Tower3D", () => ({
  getTowerTopY: () => 1,
}));
afterEach(cleanup);

const path: PolylineShape = {
  id: "tiny-route",
  kind: "polyline",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 1, y: 1, z: 0.15 },
    { x: 2, y: 1, z: 0.15 },
  ],
};

function renderHandles(strokeWidth: number, isMobile = false) {
  const onDragStart = vi.fn();
  const groundClick = vi.fn();
  const result = render(
    <div onClick={groundClick}>
      <PolylineElevationHandles3D
        path={{ ...path, strokeWidth }}
        isMobile={isMobile}
        activeIndex={null}
        onDragStart={onDragStart}
      />
    </div>
  );
  const geometries = Array.from(
    result.container.querySelectorAll("cylinderGeometry")
  );
  const grip = result.container.querySelector("sphereGeometry");
  const hit = geometries.find(
    (geometry) =>
      geometry.parentElement?.getAttribute("position")?.split(",")[0] === "1" &&
      geometry.parentElement?.querySelector('meshBasicMaterial[opacity="0"]')
  );
  return {
    ...result,
    groundClick,
    onDragStart,
    grip: grip!.getAttribute("args")!.split(",").map(Number),
    hit,
  };
}

it("scales visible elevation grips with a thin path and keeps a minimum size", () => {
  const thin = renderHandles(0.1);
  expect(thin.grip[0]).toBeLessThanOrEqual(0.06);
  thin.unmount();
  const thinner = renderHandles(0.05);
  expect(thinner.grip[0]).toBeLessThan(thin.grip[0]);
  expect(thinner.grip[0]).toBeGreaterThanOrEqual(0.035);
  thinner.unmount();
  expect(renderHandles(1).grip[0]).toBe(0.16);
});

it("keeps the mobile hit area and waypoint drag action while shrinking the grip", () => {
  const result = renderHandles(0.1, true);
  expect(result.grip[0]).toBeLessThan(0.1);
  expect(Number(result.hit!.getAttribute("args")!.split(",")[0])).toBe(0.38);
  fireEvent.pointerDown(result.hit!.parentElement!);
  expect(result.onDragStart).toHaveBeenCalledWith(expect.anything(), 0);
});

it("keeps a waypoint click from clearing selection on the ground behind it", () => {
  const { hit, onDragStart, container, groundClick } = renderHandles(0.1);
  const handle = hit!.parentElement!;
  fireEvent.pointerDown(handle);
  fireEvent.pointerUp(handle);
  fireEvent.click(handle);
  expect(onDragStart).toHaveBeenCalledOnce();
  expect(groundClick).not.toHaveBeenCalled();
  fireEvent.click(container.firstElementChild!);
  expect(groundClick).toHaveBeenCalledOnce();
});
