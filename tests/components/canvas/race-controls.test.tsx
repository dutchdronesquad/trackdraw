// @vitest-environment happy-dom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  RaceControls,
  useRaceControls,
} from "@/components/canvas/preview3d/RaceControls";
import type { PolylineShape } from "@/lib/types";

afterEach(cleanup);
const line: PolylineShape = {
  kind: "polyline",
  id: "a",
  x: 0,
  y: 0,
  rotation: 0,
  points: [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
  ],
};
function Harness({
  shapes,
  active = true,
}: {
  shapes: PolylineShape[];
  active?: boolean;
}) {
  const controls = useRaceControls(shapes, 7, active);
  return (
    <>
      <RaceControls controls={controls} disabled={false} onTop={() => {}} />
      <output>{controls.simulation?.race.length}</output>
    </>
  );
}
const button = (name: string) => screen.getByRole("button", { name });
describe("Race controls", () => {
  it("starts off, explains invalid lines and closes with Escape", () => {
    render(<Harness shapes={[{ ...line, points: [] }]} />);
    fireEvent.click(button("Race Simulation"));
    expect(screen.getByText(/two distinct points/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(button("Race Simulation")).toBeTruthy();
  });
  it("resets playback and effects on exit without modifying the line", () => {
    const snapshot = structuredClone(line);
    const shapes = [line];
    const view = render(<Harness shapes={shapes} />);
    fireEvent.click(button("Race Simulation"));
    fireEvent.click(button("Cinematic camera"));
    expect(button("Cinematic camera").getAttribute("aria-pressed")).toBe(
      "true"
    );
    fireEvent.click(button("Free orbit"));
    expect(button("Cinematic camera").getAttribute("aria-pressed")).toBe(
      "false"
    );
    fireEvent.click(button("Follow leader"));
    fireEvent.click(button("Play"));
    fireEvent.click(button("Pause"));
    fireEvent.click(button("One drone"));
    fireEvent.click(button("Light trails"));
    expect(button("Light trails").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button("Restart simulation"));
    expect(button("Pause")).toBeTruthy();
    view.rerender(<Harness shapes={shapes} active={false} />);
    view.rerender(<Harness shapes={shapes} />);
    fireEvent.click(button("Race Simulation"));
    expect(button("Light trails").getAttribute("aria-pressed")).toBe("true");
    expect(button("Play")).toBeTruthy();
    expect(line).toEqual(snapshot);
  });
});
