// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useFlyThrough } from "@/components/canvas/preview3d/useFlyThrough";

afterEach(cleanup);

it("preserves motion on exit and releases the camera when the preview stops rendering", () => {
  const { result, rerender } = renderHook(
    (active: boolean) => useFlyThrough(true, active),
    { initialProps: true }
  );
  act(() => result.current.startFlyThrough());
  act(() => result.current.stopFlyThrough());
  expect(result.current).toMatchObject({
    playing: true,
    returning: true,
    flyMode: true,
  });
  rerender(false);
  expect(result.current).toMatchObject({
    playing: false,
    returning: false,
    flyMode: false,
  });
  rerender(true);
  expect(result.current.flyMode).toBe(false);
});
