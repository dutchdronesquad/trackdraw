// @vitest-environment happy-dom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CameraFramingOverlay,
  TrackPreview3DHintOverlays,
} from "@/components/canvas/preview3d/overlays";

afterEach(cleanup);

describe("3D camera framing controls", () => {
  it("opens contextual help and drops the open tip when the selection changes", async () => {
    const props = {
      camera: { active: true, disabled: false, onFrame: vi.fn() },
      compactHints: true,
      flyMode: false,
      hasPath: true,
      hasSelectedDiveGate: false,
      hasSelectedRotatable: false,
      isMobile: true,
      readOnly: false,
      onStartFlyThrough: vi.fn(),
    };
    const { rerender } = render(
      <TrackPreview3DHintOverlays {...props} selectedPolyline={{}} />
    );
    const open = () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Show 3D controls tip" })
      );
    open();
    expect((await screen.findByRole("dialog")).textContent).toContain(
      "waypoint grip"
    );
    rerender(
      <TrackPreview3DHintOverlays
        {...props}
        selectedPolyline={null}
        hasSelectedDiveGate
      />
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    open();
    expect((await screen.findByRole("dialog")).textContent).toContain(
      "orange puck"
    );
    rerender(
      <TrackPreview3DHintOverlays {...props} selectedPolyline={null} flyMode />
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Show 3D controls tip" })
    ).toBeNull();
  });

  it("fits the course and focuses the selected item from buttons and shortcuts", () => {
    const onFrame = vi.fn();
    render(
      <CameraFramingOverlay
        active
        disabled={false}
        focusItemId="gate-1"
        onFrame={onFrame}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Fit course" }));
    expect(onFrame).toHaveBeenLastCalledWith();
    fireEvent.click(screen.getByRole("button", { name: "Top view" }));
    expect(onFrame).toHaveBeenLastCalledWith(undefined, "top");
    fireEvent.click(screen.getByRole("button", { name: "Focus item" }));
    expect(onFrame).toHaveBeenLastCalledWith("gate-1");

    onFrame.mockClear();
    fireEvent.keyDown(window, { key: "Home" });
    expect(onFrame).toHaveBeenLastCalledWith();
    fireEvent.keyDown(window, { key: "." });
    expect(onFrame).toHaveBeenLastCalledWith("gate-1");
    expect(onFrame).toHaveBeenCalledTimes(2);
  });

  it("hides Focus item without a selection and ignores shortcuts while typing or inactive", () => {
    const onFrame = vi.fn();
    const { rerender } = render(
      <>
        <input aria-label="Title" />
        <CameraFramingOverlay active disabled={false} onFrame={onFrame} />
      </>
    );
    expect(screen.queryByRole("button", { name: "Focus item" })).toBeNull();
    fireEvent.keyDown(window, { key: "." });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Title" }), {
      key: "Home",
    });
    expect(onFrame).not.toHaveBeenCalled();

    rerender(
      <CameraFramingOverlay active={false} disabled={false} onFrame={onFrame} />
    );
    fireEvent.keyDown(window, { key: "Home" });
    expect(onFrame).not.toHaveBeenCalled();
  });
});
