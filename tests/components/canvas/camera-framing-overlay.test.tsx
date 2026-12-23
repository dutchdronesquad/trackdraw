// @vitest-environment happy-dom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CameraFramingOverlay,
  StartFlyThroughButton,
} from "@/components/canvas/preview3d/overlays";

afterEach(cleanup);

describe("3D camera framing controls", () => {
  it("starts a fly-through from the dedicated button", () => {
    const start = vi.fn();
    render(<StartFlyThroughButton onClick={start} />);
    fireEvent.click(screen.getByRole("button", { name: "Fly-Through" }));
    expect(start).toHaveBeenCalledOnce();
  });

  it("offers a cinematic race alongside FPV without starting both cameras", () => {
    const fpv = vi.fn(),
      race = vi.fn();
    render(<StartFlyThroughButton onClick={fpv} onCinematic={race} />);
    fireEvent.click(screen.getByRole("button", { name: "Cinematic race" }));
    expect(race).toHaveBeenCalledOnce();
    expect(fpv).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "FPV" }));
    expect(fpv).toHaveBeenCalledOnce();
    expect(race).toHaveBeenCalledOnce();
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
