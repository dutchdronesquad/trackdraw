import { expectCleanConsole } from "../../helpers/console";
import React from "react";
import { create } from "@react-three/test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  clampOrbitTargetAboveGround,
  createTrackSurfaceTexture,
  TrackSurface3D,
} from "@/components/canvas/preview3d/shared-scene";
import { SCENE_3D_THEME } from "@/components/canvas/preview3d/theme";

const expectedConsole = expectCleanConsole();

const gridRender = vi.hoisted(() => vi.fn());

vi.mock("@react-three/drei", () => ({
  Grid: (props: Record<string, unknown>) => {
    gridRender(props);
    return null;
  },
  useTexture: Object.assign(
    vi.fn(() => ({})),
    { preload: vi.fn() }
  ),
}));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  gridRender.mockClear();
});

async function createSurface(element: React.ReactNode) {
  // Fiber 9 constructs Three.Clock internally. Assert its exact upstream
  // deprecation per scene root; all other scene warnings still fail the test.
  expectedConsole.warn(
    "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."
  );
  return create(element);
}

describe("track surface texture", () => {
  it("lifts a panned orbit target and camera back to ground level", () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(12, 4, 18);
    const controls = {
      target: new THREE.Vector3(10, -3, 10),
      update: vi.fn(),
    };

    expect(clampOrbitTargetAboveGround(camera, controls)).toBe(true);
    expect(controls.target.y).toBe(0);
    expect(camera.position.y).toBe(7);
    expect(clampOrbitTargetAboveGround(camera, controls)).toBe(false);
  });

  it("maps each checker cell to five metres across the configured field", () => {
    const texture = createTrackSurfaceTexture({
      baseColor: "#d0d8e4",
      checkerColor: "#c2ccd7",
      gridStep: 1,
      width: 60,
      height: 40,
    });

    expect(texture).toBeInstanceOf(THREE.DataTexture);
    expect(texture.repeat.x).toBe(6);
    expect(texture.repeat.y).toBe(4);
    expect(texture.wrapS).toBe(THREE.RepeatWrapping);
    expect(texture.wrapT).toBe(THREE.RepeatWrapping);
    if (!texture.image.data) throw new Error("Expected texture pixel data");
    expect(texture.image.width).toBe(64);
    expect(texture.image.height).toBe(64);
    expect(Array.from(texture.image.data.slice(0, 4))).toEqual([
      208, 216, 228, 255,
    ]);
    expect(Array.from(texture.image.data.slice(32 * 4, 33 * 4))).toEqual([
      194, 204, 215, 255,
    ]);

    texture.dispose();
  });

  it("aligns each checker cell to five non-default grid steps", () => {
    const texture = createTrackSurfaceTexture({
      baseColor: "#d0d8e4",
      checkerColor: "#c2ccd7",
      gridStep: 0.5,
      width: 60,
      height: 40,
    });

    expect(texture.repeat.x).toBe(12);
    expect(texture.repeat.y).toBe(8);

    texture.dispose();
  });

  it("keeps checker boundaries aligned with the centred grid after a field resize", () => {
    const texture = createTrackSurfaceTexture({
      baseColor: "#d0d8e4",
      checkerColor: "#c2ccd7",
      gridStep: 1,
      width: 63,
      height: 47,
    });

    expect(texture.repeat.x).toBeCloseTo(6.3);
    expect(texture.repeat.y).toBeCloseTo(4.7);
    expect(texture.offset.x + texture.repeat.x / 2).toBeCloseTo(0);
    expect(texture.offset.y + texture.repeat.y / 2).toBeCloseTo(0);

    texture.dispose();
  });

  it("keeps all surface rings clickable and disposes owned GPU resources", async () => {
    const onGroundClick = vi.fn();
    const view = await createSurface(
      React.createElement(TrackSurface3D, {
        field: { width: 60, height: 40, gridStep: 1 },
        onGroundClick,
        theme: SCENE_3D_THEME.dark,
      })
    );

    const surfaces = view.scene.findAllByType("Mesh");
    const terrain = surfaces[0].instance as THREE.Mesh;
    const border = surfaces[1].instance as THREE.Mesh;
    const floor = surfaces[2].instance as THREE.Mesh<
      THREE.PlaneGeometry,
      THREE.MeshStandardMaterial
    >;
    const terrainDispose = vi.spyOn(terrain.geometry, "dispose");
    const borderDispose = vi.spyOn(border.geometry, "dispose");
    const textureDispose = vi.spyOn(floor.material.map!, "dispose");
    expect(surfaces).toHaveLength(3);
    for (const surface of surfaces) await view.fireEvent(surface, "click");
    expect(onGroundClick).toHaveBeenCalledTimes(3);

    await view.unmount();
    expect(terrainDispose).toHaveBeenCalled();
    expect(borderDispose).toHaveBeenCalled();
    expect(textureDispose).toHaveBeenCalledTimes(1);
    terrainDispose.mockRestore();
    borderDispose.mockRestore();
    textureDispose.mockRestore();
  });

  it.each(["dark", "light"] as const)(
    "passes the configured %s minor and five-cell section hierarchy to the grid",
    async (themeName) => {
      const theme = SCENE_3D_THEME[themeName];
      const field = { width: 75, height: 45, gridStep: 0.5 };

      const view = await createSurface(
        React.createElement(TrackSurface3D, { field, theme })
      );

      const props = gridRender.mock.calls.at(-1)?.[0] as
        Record<string, unknown> | undefined;
      expect(props).toEqual(
        expect.objectContaining({
          args: [field.width, field.height],
          cellColor: theme.gridCell,
          cellSize: field.gridStep,
          cellThickness: theme.gridCellThickness,
          infiniteGrid: false,
          sectionColor: theme.gridSection,
          sectionSize: field.gridStep * 5,
          sectionThickness: theme.gridSectionThickness,
        })
      );
      expect(theme.gridSectionThickness).toBeGreaterThan(
        theme.gridCellThickness
      );

      await view.unmount();
    }
  );
});
