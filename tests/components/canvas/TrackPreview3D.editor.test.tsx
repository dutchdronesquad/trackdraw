// @vitest-environment happy-dom

import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeEvent } from "@react-three/fiber";
import TrackPreview3D from "@/components/canvas/editor/TrackPreview3D";
import { SCENE_3D_THEME } from "@/components/canvas/preview3d/theme";
import { normalizeDesign } from "@/lib/track/design";
import type { PolylineShape, Shape } from "@/lib/types";
import { useEditor } from "@/store/editor";

const previewTestState = vi.hoisted(() => ({ isMobile: false }));

vi.mock("@/lib/browser-lazy", () => ({
  browserLazy: () =>
    function MockDroneCamera() {
      return <div data-testid="drone-camera" />;
    },
}));

vi.mock("@react-three/fiber", () => {
  function getRenderableCanvasChildren(
    children: React.ReactNode
  ): React.ReactNode[] {
    return React.Children.toArray(children).flatMap((child) => {
      if (!React.isValidElement(child)) return [];
      if (child.type === React.Fragment) {
        return getRenderableCanvasChildren(
          (child.props as { children?: React.ReactNode }).children
        );
      }
      return typeof child.type === "string" ? [] : [child];
    });
  }

  function MockCanvas({ children }: { children: React.ReactNode }) {
    return (
      <div data-testid="r3f-canvas">
        {getRenderableCanvasChildren(children)}
      </div>
    );
  }

  return {
    Canvas: MockCanvas,
    useFrame: vi.fn(),
    useThree: vi.fn(
      (select) =>
        select?.({
          invalidate: vi.fn(),
          gl: { domElement: document.createElement("canvas") },
        }) ?? {
          camera: { position: { distanceTo: vi.fn(() => 10) } },
          size: { width: 640, height: 480 },
          gl: {
            domElement: {
              addEventListener: vi.fn(),
              removeEventListener: vi.fn(),
              toDataURL: vi.fn(() => ""),
            },
          },
        }
    ),
  };
});

vi.mock("@react-three/drei", () => ({
  Grid: () => <div data-testid="preview-grid" />,
  OrbitControls: () => <div data-testid="orbit-controls" />,
  useTexture: Object.assign(
    vi.fn(() => ({})),
    { preload: vi.fn() }
  ),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsTouchDevice: () => previewTestState.isMobile,
  useIsMobileLayout: () => previewTestState.isMobile,
}));

vi.mock("@/hooks/useTheme", () => ({
  useTheme: () => "dark",
}));

vi.mock("@/hooks/usePerfMetric", () => ({
  usePerfMetric: () => {},
}));

vi.mock("@/hooks/account/useDeveloperMode", () => ({
  useDeveloperMode: () => ({ enabled: false, setEnabled: vi.fn() }),
}));

vi.mock("@/components/canvas/preview3d/shared-scene", () => ({
  CameraCapture: () => <div data-testid="camera-capture" />,
  MemoShape3D: ({
    isSelected,
    onSelect,
    shape,
  }: {
    isSelected: boolean;
    onSelect: (event: ThreeEvent<MouseEvent>, shapeId: string) => void;
    shape: Shape;
  }) => (
    <button
      aria-label={`Select ${shape.id}`}
      data-selected={String(isSelected)}
      data-shape-id={shape.id}
      data-testid={`shape-3d-${shape.id}`}
      onClick={() =>
        onSelect(
          {
            ctrlKey: false,
            delta: 0,
            metaKey: false,
            shiftKey: false,
            stopPropagation: vi.fn(),
          } as unknown as ThreeEvent<MouseEvent>,
          shape.id
        )
      }
      type="button"
    />
  ),
  GradientSky: () => null,
  ORBIT_MAX_POLAR_ANGLE: Math.PI / 2 - (4 * Math.PI) / 180,
  ScreenshotHelper: () => <div data-testid="screenshot-helper" />,
  TrackSurface3D: ({
    field,
    onGroundClick,
    theme,
  }: {
    field: { width: number; height: number; gridStep: number };
    onGroundClick?: (event: ThreeEvent<MouseEvent>) => void;
    theme: { gridCell: string; gridSection: string };
  }) => (
    <button
      aria-label="Preview grid"
      data-field={`${field.width}x${field.height}@${field.gridStep}`}
      data-grid-cell={theme.gridCell}
      data-grid-section={theme.gridSection}
      data-has-ground-click={String(Boolean(onGroundClick))}
      data-testid="preview-grid"
      onClick={() =>
        onGroundClick?.({
          delta: 0,
          stopPropagation: vi.fn(),
        } as unknown as ThreeEvent<MouseEvent>)
      }
      type="button"
    />
  ),
  useCatalogTextureWarmup: () => {},
  WheelBridge: () => <div data-testid="wheel-bridge" />,
}));

vi.mock("@/components/canvas/editor/rotation-ring", () => ({
  GateRotateHandle3D: () => <div data-testid="compass" />,
}));

vi.mock("@/components/canvas/editor/move-grip", () => ({
  ObstacleMoveGrip3D: () => <div data-testid="move-grip" />,
}));

vi.mock("@/components/canvas/editor/edit-scene-content", () => ({
  ObstacleElevationHandle3D: () => null,
  DiveGateTiltHandle3D: () => null,
  PolylineElevationHandles3D: ({ path }: { path: PolylineShape }) => (
    <div data-path-id={path.id} data-testid="polyline-elevation-handles" />
  ),
}));

vi.mock("@/components/canvas/preview3d/overlays", () => ({
  CameraFramingOverlay: () => <div data-testid="camera-framing" />,
  FieldWatermark: () => <div data-testid="field-watermark" />,
}));

vi.mock("@/components/canvas/preview3d/fly-player/Launcher", () => ({
  FlyPlayerLauncher: () => (
    <button data-testid="start-fly-through">Fly-Through</button>
  ),
}));

const inventory = {
  gate: 0,
  ladder: 0,
  divegate: 0,
  startfinish: 0,
  flag: 0,
  cone: 0,
  barrier: 0,
  gymbench: 0,
  vaultingbox: 0,
  tunnel: 0,
};

function createPreviewDesign(routeLocked: boolean) {
  return normalizeDesign({
    id: "preview-layout",
    version: 2,
    title: "3D interaction layout",
    description: "",
    tags: [],
    authorName: "",
    inventory,
    field: { width: 60, height: 40, origin: "tl", gridStep: 1, ppm: 20 },
    mapReference: null,
    shapes: [
      {
        id: "route-1",
        kind: "polyline",
        x: 0,
        y: 0,
        rotation: 0,
        locked: routeLocked,
        points: [
          { x: 5, y: 8, z: 0 },
          { x: 20, y: 14, z: 1.2 },
        ],
      },
      {
        id: "gate-1",
        kind: "gate",
        x: 14,
        y: 11,
        rotation: 0,
        width: 2,
        height: 2,
      },
    ],
    createdAt: "2026-04-13T10:00:00.000Z",
    updatedAt: "2026-04-13T10:00:00.000Z",
  });
}

describe("TrackPreview3D editor interactions", () => {
  beforeEach(() => {
    previewTestState.isMobile = false;
    useEditor.getState().newProject();
    useEditor.getState().clearHistory();
  });

  afterEach(() => {
    cleanup();
    useEditor.getState().newProject();
    useEditor.getState().clearHistory();
  });

  it.each([true, false])(
    "shows the compass only on editable gates (locked=%s)",
    (locked) => {
      const state = useEditor.getState();
      state.replaceDesign(createPreviewDesign(false));
      state.updateShape("gate-1", { locked });
      state.setSelection(["gate-1"]);
      render(<TrackPreview3D />);
      expect(Boolean(screen.queryByTestId("compass"))).toBe(!locked);
    }
  );

  it("offers the move grip for one editable obstacle only", () => {
    const state = useEditor.getState();
    state.replaceDesign(createPreviewDesign(false));
    const other = state.addShape({
      kind: "gate",
      x: 30,
      y: 20,
      rotation: 0,
      width: 2,
      height: 2,
    });
    const cone = state.addShape({
      kind: "cone",
      x: 40,
      y: 20,
      rotation: 0,
      radius: 0.2,
    });
    state.setSelection(["gate-1"]);
    const view = render(<TrackPreview3D />);
    const grip = () => screen.queryByTestId("move-grip");
    expect(grip()).toBeTruthy();

    for (const ids of [["gate-1", other], [cone], ["route-1"], []]) {
      act(() => useEditor.getState().setSelection(ids));
      expect(grip()).toBeNull();
    }
    act(() => useEditor.getState().setSelection(["gate-1"]));
    expect(grip()).toBeTruthy();
    act(() => useEditor.getState().setActiveTool("gate"));
    expect(grip()).toBeNull();
    act(() => {
      useEditor.getState().setActiveTool("select");
      useEditor.getState().setSelection(["gate-1"]);
    });
    expect(grip()).toBeTruthy();
    view.rerender(<TrackPreview3D readOnly />);
    expect(grip()).toBeNull();
    view.rerender(<TrackPreview3D active={false} />);
    expect(grip()).toBeNull();
    view.rerender(<TrackPreview3D />);
    act(() => useEditor.getState().updateShape("gate-1", { locked: true }));
    expect(grip()).toBeNull();
  });

  it("keeps a locked selected route selected without waypoint elevation controls", () => {
    const state = useEditor.getState();
    state.replaceDesign(createPreviewDesign(true));
    state.setSelection(["route-1"]);

    render(<TrackPreview3D />);

    expect(
      screen.getByTestId("shape-3d-route-1").getAttribute("data-selected")
    ).toBe("true");
    expect(screen.queryByTestId("polyline-elevation-handles")).toBeNull();
    expect(screen.getByTestId("start-fly-through")).toBeTruthy();
  });

  it("selects a locked route when clicking it in 3D", () => {
    const state = useEditor.getState();
    state.replaceDesign(createPreviewDesign(true));
    state.setSelection(["gate-1"]);

    render(<TrackPreview3D />);
    fireEvent.click(screen.getByTestId("shape-3d-route-1"));

    expect(useEditor.getState().session.selection).toEqual(["route-1"]);
  });

  it("keeps waypoint elevation controls for an editable selected route", () => {
    const state = useEditor.getState();
    state.replaceDesign(createPreviewDesign(false));
    state.setSelection(["route-1"]);

    render(<TrackPreview3D />);

    expect(
      screen.getByTestId("shape-3d-route-1").getAttribute("data-selected")
    ).toBe("true");
    expect(
      screen
        .getByTestId("polyline-elevation-handles")
        .getAttribute("data-path-id")
    ).toBe("route-1");
    expect(screen.getByTestId("start-fly-through")).toBeTruthy();
  });

  it("keeps the shared surface wiring and read-only mobile assumptions intact", () => {
    previewTestState.isMobile = true;
    const state = useEditor.getState();
    state.replaceDesign(createPreviewDesign(false));
    state.setSelection(["gate-1"]);

    render(<TrackPreview3D readOnly />);

    const surface = screen.getByTestId("preview-grid");
    expect(surface.getAttribute("data-field")).toBe("60x40@1");
    expect(surface.getAttribute("data-grid-cell")).toBe(
      SCENE_3D_THEME.dark.gridCell
    );
    expect(surface.getAttribute("data-grid-section")).toBe(
      SCENE_3D_THEME.dark.gridSection
    );
    expect(surface.getAttribute("data-has-ground-click")).toBe("true");
    expect(screen.queryByTestId("start-fly-through")).toBeNull();

    fireEvent.click(surface);
    expect(useEditor.getState().session.selection).toEqual([]);
  });
});
