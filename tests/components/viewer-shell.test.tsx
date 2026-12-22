// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ViewerShell from "@/components/editor/viewer/EditorShell";

vi.mock("@/lib/browser-lazy", () => ({
  browserLazy:
    () =>
    ({ active }: { active?: boolean }) =>
      active === undefined ? null : <p>3D preview</p>,
}));
vi.mock("@/hooks/use-mobile", () => ({
  usePhoneBar: () => false,
  useIsMobileLayout: () => false,
  useIsMobile: () => false,
}));
vi.mock("@/hooks/usePerfMetric", () => ({ usePerfMetric: () => {} }));
afterEach(cleanup);

it("mounts the read-only 3D renderer when a route link changes the initial view", () => {
  const { rerender } = render(<ViewerShell initialTab="2d" />);
  expect(screen.queryByText("3D preview")).toBeNull();
  rerender(<ViewerShell initialTab="3d" />);
  expect(screen.getByText("3D preview")).toBeTruthy();
});
