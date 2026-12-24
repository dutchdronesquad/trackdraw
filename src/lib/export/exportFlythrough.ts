import { SCENE_3D_THEME } from "@/components/canvas/preview3d/theme";
import {
  gridBorder,
  gridSurround,
  gridTerrainSize,
  GRID_SKY_FRAGMENT,
} from "@/lib/track/design-grid";
import { attachScenery, type SceneryOptions } from "@/lib/track/scenery";
import { getLeadIn } from "@/lib/track/lead-in";
import { createLeadIn3D } from "@/lib/track/lead-in-3d";
import { colorRaceLineTube } from "@/lib/track/race-line-color-3d";
import * as THREE from "three";
import {
  BufferTarget,
  CanvasSource,
  canEncodeVideo,
  Output,
  Mp4OutputFormat,
} from "mediabunny";
import { REDUCED_MOTION_QUERY } from "@/lib/track/beachflag";
import type { addFlagSceneShapes } from "./flythrough/flag";
import { addFlythroughShapes } from "@/lib/export/flythroughSceneShapes";
import { isSharedFlythroughTexture } from "@/lib/export/flythrough/shared";
import {
  DEFAULT_FLYTHROUGH_QUALITY,
  FLYTHROUGH_QUALITIES,
  type FlythroughProgress,
  type FlythroughQuality,
  type FlythroughTheme,
} from "@/lib/export/shared";
import { FPV_PATH_HEIGHT_OFFSET } from "@/lib/track/fpvCamera";
import {
  FPS,
  createVideoPath,
  createVideoSampler,
} from "./flythrough/video-path";
import {
  normalizeFpvSettings,
  type FpvSettings,
} from "@/lib/track/fpv-settings";

import type { PolylineShape, Shape, TrackDesign } from "@/lib/types";

const MAX_GRID_CELLS_PER_AXIS = 4096;
const TRACK_BORDER_WIDTH = 0.45;
const TRACK_BORDER_HEIGHT = 0.08;

const THEME = {
  dark: { ...SCENE_3D_THEME.dark, ambientIntensity: 0.7, dirIntensity: 1.4 },
  light: { ...SCENE_3D_THEME.light, ambientIntensity: 1.2, dirIntensity: 1.8 },
};

const GRID_VERT = `
  out vec2 vGridPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vGridPosition = position.xy;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;
const GRID_FRAG = `
  uniform vec3 cellColor;
  uniform vec3 sectionColor;
  uniform float cellSize;
  uniform float sectionSize;
  uniform float cellThickness;
  uniform float sectionThickness;
  in vec2 vGridPosition;
  out vec4 gridColor;

  float gridLine(vec2 position, float size, float thickness) {
    vec2 coordinate = position / size;
    vec2 derivative = max(fwidth(coordinate), vec2(0.000001));
    vec2 distanceToLine = abs(fract(coordinate - 0.5) - 0.5);
    vec2 line = 1.0 - smoothstep(
      derivative * thickness * 0.35,
      derivative * thickness * 0.85,
      distanceToLine
    );
    return max(line.x, line.y);
  }

  void main() {
    float minor = gridLine(vGridPosition, cellSize, cellThickness);
    float major = gridLine(vGridPosition, sectionSize, sectionThickness);
    float alpha = max(minor * 0.72, major * 0.96);
    if (alpha < 0.01) discard;
    gridColor = vec4(mix(cellColor, sectionColor, major), alpha);
  }
`;

const SKY_VERT = `
  varying vec3 vWorldPos;
  void main() {
    vWorldPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

function getOrderedShapes(design: TrackDesign): Shape[] {
  return design.shapeOrder
    .map((id) => design.shapeById[id])
    .filter((shape): shape is Shape => Boolean(shape));
}

type FlythroughSurfaceField = Pick<
  TrackDesign["field"],
  "width" | "height" | "gridStep"
>;

export function resolveFlythroughGridStep({
  width,
  height,
  gridStep,
}: FlythroughSurfaceField) {
  const longest = Math.max(width, height);
  const safeGridStep = Number.isFinite(gridStep) && gridStep > 0 ? gridStep : 1;
  return Math.max(safeGridStep, longest / MAX_GRID_CELLS_PER_AXIS);
}

function hexToRgba(hex: string): [number, number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255, 255];
}

function createFlythroughCheckerTexture({
  baseColor,
  checkerColor,
  width,
  height,
  gridStep,
}: {
  baseColor: string;
  checkerColor: string;
  width: number;
  height: number;
  gridStep: number;
}) {
  const base = hexToRgba(baseColor);
  const checker = hexToRgba(checkerColor);
  const size = 64;
  const checkerPixelSize = size / 2;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const color =
        x < checkerPixelSize === y < checkerPixelSize ? base : checker;
      data.set(color, (y * size + x) * 4);
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  const textureSizeMeters = gridStep * 10;
  texture.repeat.set(width / textureSizeMeters, height / textureSizeMeters);
  texture.offset.set(-texture.repeat.x / 2, -texture.repeat.y / 2);
  texture.needsUpdate = true;
  return texture;
}

function createRectangularRingShape({
  innerHeight,
  innerWidth,
  outerHeight,
  outerWidth,
}: {
  innerHeight: number;
  innerWidth: number;
  outerHeight: number;
  outerWidth: number;
}) {
  const shape = new THREE.Shape();
  shape.moveTo(-outerWidth / 2, -outerHeight / 2);
  shape.lineTo(outerWidth / 2, -outerHeight / 2);
  shape.lineTo(outerWidth / 2, outerHeight / 2);
  shape.lineTo(-outerWidth / 2, outerHeight / 2);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-innerWidth / 2, -innerHeight / 2);
  hole.lineTo(-innerWidth / 2, innerHeight / 2);
  hole.lineTo(innerWidth / 2, innerHeight / 2);
  hole.lineTo(innerWidth / 2, -innerHeight / 2);
  hole.closePath();
  shape.holes.push(hole);
  return shape;
}

export function createFlythroughSurface(
  field: FlythroughSurfaceField,
  themeName: FlythroughTheme
) {
  const { width, height } = field;
  const cx = width / 2;
  const cz = height / 2;
  const longest = Math.max(width, height);
  const terrainSize = gridTerrainSize(longest);
  const gridStep = resolveFlythroughGridStep(field);
  const sectionSize = gridStep * 5;
  const theme = THEME[themeName];
  const group = new THREE.Group();
  group.name = "flythrough-track-surface";
  const borderOuterWidth = width + TRACK_BORDER_WIDTH * 2;
  const borderOuterHeight = height + TRACK_BORDER_WIDTH * 2;

  const terrain = new THREE.Mesh(
    new THREE.ShapeGeometry(
      createRectangularRingShape({
        innerHeight: borderOuterHeight,
        innerWidth: borderOuterWidth,
        outerHeight: terrainSize,
        outerWidth: terrainSize,
      })
    ),
    new THREE.ShaderMaterial(
      gridSurround(width, height, theme.terrainColor, theme.skyHorizon)
    )
  );
  terrain.name = "flythrough-terrain";
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.set(cx, -0.075, cz);
  group.add(terrain);

  const border = new THREE.Mesh(
    new THREE.ExtrudeGeometry(
      createRectangularRingShape({
        innerHeight: height,
        innerWidth: width,
        outerHeight: borderOuterHeight,
        outerWidth: borderOuterWidth,
      }),
      { bevelEnabled: false, depth: TRACK_BORDER_HEIGHT, steps: 1 }
    ),
    new THREE.ShaderMaterial(
      gridBorder(width, height, gridStep, theme.groundBorder, theme.gridAccent)
    )
  );
  border.name = "flythrough-track-border";
  border.position.set(cx, -TRACK_BORDER_HEIGHT - 0.01, cz);
  border.rotation.x = -Math.PI / 2;
  group.add(border);

  const checkerTexture = createFlythroughCheckerTexture({
    baseColor: theme.groundColor,
    checkerColor: theme.groundChecker,
    width,
    height,
    gridStep,
  });
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: checkerTexture,
      roughness: 0.98,
      metalness: 0,
    })
  );
  mat.name = "flythrough-track-mat";
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(cx, -0.009, cz);
  group.add(mat);

  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.ShaderMaterial({
      uniforms: {
        cellColor: { value: new THREE.Color(theme.gridCell) },
        sectionColor: { value: new THREE.Color(theme.gridSection) },
        cellSize: { value: gridStep },
        sectionSize: { value: sectionSize },
        cellThickness: { value: theme.gridCellThickness },
        sectionThickness: { value: theme.gridSectionThickness },
      },
      vertexShader: GRID_VERT,
      fragmentShader: GRID_FRAG,
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
    })
  );
  grid.name = "flythrough-track-grid";
  grid.rotation.x = -Math.PI / 2;
  grid.position.set(cx, 0.006, cz);
  grid.renderOrder = 1;
  group.add(grid);

  return {
    group,
    ownedTextures: [checkerTexture] as THREE.Texture[],
    gridStep,
    sectionSize,
    terrainSize,
  };
}

export function disposeFlythroughSceneResources(
  root: THREE.Object3D,
  ownedTextures: Iterable<THREE.Texture>
) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set(ownedTextures);

  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh ||
      object instanceof THREE.Line ||
      object instanceof THREE.LineSegments
    ) {
      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of objectMaterials) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (
            value instanceof THREE.Texture &&
            !isSharedFlythroughTexture(value)
          ) {
            textures.add(value);
          }
        }
      }
    }
  });

  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

function loadWatermarkTexture(
  isDark: boolean
): Promise<THREE.CanvasTexture | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = 3;
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = isDark ? 0.12 : 0.06;
      ctx.drawImage(img, 0, 0, w, h);
      resolve(new THREE.CanvasTexture(c));
    };
    img.onerror = () => resolve(null);
    img.src = `/assets/brand/trackdraw-logo-mono-${
      isDark ? "darkbg" : "lightbg"
    }.svg`;
  });
}

export async function exportFlythrough(
  design: TrackDesign,
  filename: string,
  themeName: FlythroughTheme,
  onProgress?: (progress: FlythroughProgress) => void,
  options?: Partial<FpvSettings>,
  scenery?: SceneryOptions & { quality: "full" | null },
  seamless = false,
  quality: FlythroughQuality = DEFAULT_FLYTHROUGH_QUALITY
): Promise<void> {
  const {
    quality: sceneryQuality = null,
    hall = false,
    showGrid = false,
    safetyNets = true,
  } = scenery ?? {};
  const { width, height, bitrate } = FLYTHROUGH_QUALITIES[quality];
  if (
    !(await canEncodeVideo("avc", { width, height, bitrate, frameRate: FPS }))
  ) {
    throw new DOMException("H.264 encoding unavailable", "NotSupportedError");
  }

  return new Promise<void>((resolve, reject) => {
    const shapes = getOrderedShapes(design);
    const polyline = shapes.find(
      (shape): shape is PolylineShape =>
        shape.kind === "polyline" && shape.points.length >= 2
    );
    if (!polyline) {
      return reject(new Error("No track path to fly through"));
    }

    const settings = normalizeFpvSettings(options);
    const curveResult = createVideoPath(polyline, seamless);
    if (!curveResult) {
      return reject(new Error("Could not compute flight path"));
    }

    const { lap, loop } = curveResult;
    const { width: fw, height: fh } = design.field;
    const cx = fw / 2;
    const cz = fh / 2;

    const t = THEME[themeName];
    const isDark = themeName === "dark";

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.style.cssText =
      "position:fixed;left:-9999px;top:-9999px;pointer-events:none;opacity:0;";
    document.body.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(1);

    const scene = new THREE.Scene();
    const flags: Array<ReturnType<typeof addFlagSceneShapes>> = [];
    const reduceMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    scene.background = new THREE.Color(t.bg);
    scene.fog = new THREE.Fog(t.skyHorizon, 80, 260);

    const skySphere = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: {
          topColor: { value: new THREE.Color(t.skyTop) },
          horizonColor: { value: new THREE.Color(t.skyHorizon) },
        },
        vertexShader: SKY_VERT,
        fragmentShader: GRID_SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
      })
    );
    skySphere.renderOrder = -1;
    let scenery: ReturnType<typeof attachScenery> | undefined;
    if (sceneryQuality) {
      try {
        scenery = attachScenery(
          scene,
          design.field,
          "full",
          hall,
          showGrid,
          safetyNets
        );
      } catch (error) {
        // Never silently replace the selected venue with the design surface.
        skySphere.geometry.dispose();
        skySphere.material.dispose();
        renderer.dispose();
        canvas.remove();
        return reject(error);
      }
    }
    const camera = new THREE.PerspectiveCamera(
      settings.fov,
      width / height,
      0.1,
      Math.max(500, scenery ? scenery.fog.far + 1 : 0)
    );
    const ownedTextures = new Set<THREE.Texture>();
    if (scenery) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      // The course and lighting stay fixed for every frame of the recording.
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      skySphere.geometry.dispose();
      skySphere.material.dispose();
    } else {
      scene.add(skySphere);
      scene.add(new THREE.AmbientLight(0xffffff, t.ambientIntensity));
      const dirLight = new THREE.DirectionalLight(0xffffff, t.dirIntensity);
      dirLight.position.set(cx + 12, 28, cz + 8);
      scene.add(dirLight);
      if (isDark) {
        const tealLight = new THREE.PointLight(0x2dd4bf, 0.3);
        tealLight.position.set(cx - 10, 8, cz - 5);
        scene.add(tealLight);
        const blueLight = new THREE.PointLight(0x60a5fa, 0.25);
        blueLight.position.set(cx + 15, 6, cz + 12);
        scene.add(blueLight);
      }

      const surface = createFlythroughSurface(design.field, themeName);
      scene.add(surface.group);
      surface.ownedTextures.forEach((texture) => ownedTextures.add(texture));
    }

    const tubeSegments = Math.min(curveResult.segmentCount * 3, 800);
    const geometry = new THREE.TubeGeometry(
      lap,
      tubeSegments,
      0.06,
      6,
      Boolean(polyline.closed)
    );
    colorRaceLineTube(geometry, polyline, FPV_PATH_HEIGHT_OFFSET);
    const tube = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    );
    scene.add(tube);
    const entry = loop ? null : getLeadIn(polyline);
    if (entry) scene.add(createLeadIn3D(entry, FPV_PATH_HEIGHT_OFFSET));

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      for (const flag of flags) {
        scene.remove(flag.group);
        flag.dispose();
      }
      scenery?.dispose();
      disposeFlythroughSceneResources(scene, ownedTextures);
      renderer.dispose();
      if (document.body.contains(canvas)) document.body.removeChild(canvas);
    };

    const {
      duration: loopDurationS,
      frames: totalFrames,
      frameDuration,
      sample,
    } = createVideoSampler(curveResult, settings);
    const reportProgress = (encodedFrames: number) => {
      onProgress?.({
        progress: encodedFrames / totalFrames,
        encodedFrames,
        totalFrames,
        videoDurationSeconds: loopDurationS,
      });
    };

    const tickCamera = (pose: ReturnType<typeof sample>) => {
      camera.position.copy(pose.position);
      if (!scenery) skySphere.position.copy(pose.position);
      camera.up.copy(pose.up);
      camera.lookAt(pose.lookTarget);
      camera.rotateZ(pose.bankAngle);
    };

    const downloadBlob = (blob: Blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    };

    void (async () => {
      try {
        await addFlythroughShapes(scene, shapes, flags);

        const wmTex = scenery ? null : await loadWatermarkTexture(isDark);
        if (wmTex) {
          ownedTextures.add(wmTex);
          const aspect = wmTex.image.width / wmTex.image.height;
          const planeW = Math.min(fw * 0.55, fh * 0.55 * aspect);
          const planeH = planeW / aspect;
          const wm = new THREE.Mesh(
            new THREE.PlaneGeometry(planeW, planeH),
            new THREE.MeshBasicMaterial({
              map: wmTex,
              transparent: true,
              depthWrite: false,
            })
          );
          wm.rotation.x = -Math.PI / 2;
          wm.position.set(cx, 0.015, cz);
          scene.add(wm);
        }

        const firstPose = sample(0);
        tickCamera(firstPose);
        renderer.render(scene, camera);

        const target = new BufferTarget();
        const output = new Output({
          format: new Mp4OutputFormat(),
          target,
        });

        const videoSource = new CanvasSource(canvas, {
          codec: "avc",
          bitrate,
          keyFrameInterval: 1,
        });
        output.addVideoTrack(videoSource);

        await output.start();
        reportProgress(0);

        for (let i = 0; i < totalFrames; i++) {
          const timestamp = i * frameDuration;
          if (i > 0) tickCamera(sample(i));
          for (const flag of flags)
            flag.setTime(
              reduceMotion ? null : timestamp,
              loop ? loopDurationS : undefined
            );
          renderer.render(scene, camera);

          await videoSource.add(
            timestamp,
            Math.min(frameDuration, loopDurationS - timestamp)
          );

          if ((i + 1) % 10 === 0) {
            reportProgress(i + 1);
            await new Promise<void>((r) => setTimeout(r, 0));
          }
        }

        await output.finalize();
        reportProgress(totalFrames);
        cleanup();
        downloadBlob(new Blob([target.buffer!], { type: "video/mp4" }));
        resolve();
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    })();
  });
}
