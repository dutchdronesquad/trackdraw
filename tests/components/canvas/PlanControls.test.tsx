// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PlanControls } from "@/components/canvas/PlanControls";

afterEach(cleanup);

it("fits the plan and keeps mouse hints behind the controls button", () => {
  const fit = vi.fn();
  render(<PlanControls onFit={fit} />);
  const button = screen.getByRole("button", { name: "Fit to window" });
  expect(button.getAttribute("aria-keyshortcuts")).toBe("0");
  fireEvent.click(button);
  expect(fit).toHaveBeenCalledOnce();
  expect(screen.queryByText("Mid-click")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Canvas controls" }));
  expect(screen.getByText("Mid-click")).toBeTruthy();
  expect(screen.getByText("Right-click")).toBeTruthy();
  expect(screen.getByText("Alt")).toBeTruthy();
});

it("shows field size and grid in the viewer without editing hints", () => {
  render(
    <PlanControls
      onFit={vi.fn()}
      viewer={{ fieldLabel: "46×42 m", gridLabel: "1 m" }}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Canvas controls" }));
  expect(screen.getByText("46×42 m · Grid 1 m")).toBeTruthy();
  expect(screen.getByText("Drag to pan, wheel to zoom")).toBeTruthy();
  expect(screen.queryByText("Right-click")).toBeNull();
});
