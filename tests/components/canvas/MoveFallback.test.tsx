// @vitest-environment happy-dom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MoveFallback } from "@/components/canvas/editor/MoveFallback";
import { useObstacleMove } from "@/store/obstacle-move";

afterEach(() => {
  cleanup();
  useObstacleMove.setState(useObstacleMove.getInitialState(), true);
});

it("explains how to get the grip back and offers other ways", () => {
  const onOpenSplit = vi.fn();
  render(
    <MoveFallback compact={false} split={false} onOpenSplit={onOpenSplit} />
  );
  expect(screen.queryByRole("status")).toBeNull();
  act(() => useObstacleMove.setState({ blocker: "small" }));
  expect(screen.getByText("Zoom in to move here")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Inspect" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Split view" }));
  expect(onOpenSplit).toHaveBeenCalledOnce();
  act(() => useObstacleMove.setState({ blocker: "covered" }));
  expect(screen.getByText("Orbit or pan to move here")).toBeTruthy();
});
