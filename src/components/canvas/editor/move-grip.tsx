import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { useTranslations } from "use-intl";
import { getShapeTopY } from "@/components/canvas/preview3d/items/TrackItem3D";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import {
  getTrackElementCatalogEntry,
  getTrackElementCatalogIdentity,
} from "@/lib/track/elements/catalog";
import { getDiveGateVisualSpec } from "@/lib/track/elements/visual";
import {
  getPreviewRotationGuideDegrees,
  type OrientationShape,
} from "@/lib/track/orientation";
import { resolveDiveGateElevation } from "@/lib/track/render3d-layout";
import { useHandleReading } from "@/store/handle-reading";
import { useObstacleMove } from "@/store/obstacle-move";
import {
  elevationStaffOffset,
  knobHitRadius,
  TILT_ARC_OFFSET,
  tiltArcHitRadius,
} from "./edit-scene-content";
import {
  drawAxis,
  drawLeader,
  drawMoveGrip,
  drawMovePath,
  drawReadout,
  drawSnapBrackets,
  formatMoveValue,
} from "./move-grip-display";
import {
  moveGripHitSize,
  placeMoveGrip,
  type MoveGripSpot,
} from "./move-grip-fit";
import { groundRingRadius, RingProjection } from "./rotation-ring-projection";
import { gripHitBox } from "./rotation-ring-size";
import { MOVE_PLANE_Y, useObstacleMove3D } from "./useObstacleMove3D";

const MOVED_MS = 1800;
const CANCELLED_MS = 1600;
const FADE_MS = 400;
const COVER_CHECK_MS = 150;
const rad = Math.PI / 180;

type Props = {
  shape: OrientationShape;
  isMobile: boolean;
  dark: boolean;
  /** The phone layout has panels along the top and bottom. */
  compact: boolean;
};

/** Metre-sized hit areas of the height and tilt handles of this item. */
function getHandleTargets(
  shape: OrientationShape,
  camera: THREE.Camera,
  isMobile: boolean
) {
  if (
    shape.kind !== "ladder" &&
    shape.kind !== "tower" &&
    shape.kind !== "divegate"
  )
    return [];
  const reading = useHandleReading.getState();
  const live = (kind: "elevation" | "tilt" | "rotation", value: number) =>
    reading?.id === shape.id && reading.kind === kind ? reading.value : value;

  if (shape.kind !== "divegate") {
    const entry = getTrackElementCatalogEntry(
      getTrackElementCatalogIdentity(shape.meta)?.elementId
    );
    if (
      entry?.kind === shape.kind &&
      "editable" in entry &&
      entry.editable?.dimensions === false
    )
      return [];
  }

  const visual =
    shape.kind === "divegate" ? getDiveGateVisualSpec(shape) : null;
  const variant = visual?.variant;
  const height = live(
    "elevation",
    shape.kind === "divegate"
      ? resolveDiveGateElevation(
          shape.elevation,
          variant === "arch" || variant === "launch" ? variant : "generic"
        )
      : (shape.elevation ?? 0)
  );
  // The height staff stays on the right of the screen.
  const right = new THREE.Vector3()
    .setFromMatrixColumn(camera.matrixWorld, 0)
    .setY(0)
    .normalize()
    .multiplyScalar(elevationStaffOffset(shape));
  const targets = [
    {
      point: new THREE.Vector3(shape.x + right.x, height, shape.y + right.z),
      radius: knobHitRadius(isMobile),
    },
  ];
  if (shape.kind !== "divegate" || visual) return targets;

  const radius = (shape.width ?? 2.8) / 2;
  const yaw = -live("rotation", shape.rotation) * rad;
  for (let angle = 0; angle <= 90; angle += 10) {
    targets.push({
      point: new THREE.Vector3(
        radius + TILT_ARC_OFFSET,
        radius * Math.sin(angle * rad),
        -radius * Math.cos(angle * rad)
      )
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw)
        .add(new THREE.Vector3(shape.x, height, shape.y)),
      radius: tiltArcHitRadius(isMobile),
    });
  }
  return targets;
}

/** True when a panel or button lies over part of the hit area. */
function isCovered(canvas: HTMLCanvasElement, x: number, y: number, r: number) {
  const { left, top } = canvas.getBoundingClientRect();
  return [
    [0, 0],
    [-r, -r],
    [r, -r],
    [-r, r],
    [r, r],
  ].some(([dx, dy]) => {
    const element = document.elementFromPoint(left + x + dx, top + y + dy);
    return (
      !!element &&
      element !== canvas &&
      // An open menu disables pointer events on the page. Nothing covers us.
      element !== document.body &&
      element !== document.documentElement
    );
  });
}

export function ObstacleMoveGrip3D({ shape, isMobile, dark, compact }: Props) {
  const t = useTranslations("editor.moveHandle");
  const { unitSystem } = useMeasurementUnitSystem();
  const gl = useThree((state) => state.gl);
  const group = useRef<THREE.Group>(null);
  const cache = useRef<ReturnType<typeof createGripCache> | null>(null);
  const press = useObstacleMove3D(shape.id, isMobile);

  useLayoutEffect(() => {
    const state = createGripCache();
    cache.current = state;
    gl.domElement.parentElement?.appendChild(state.canvas);
    return () => {
      state.canvas.remove();
      cache.current = null;
    };
  }, [gl]);
  useLayoutEffect(() => {
    if (cache.current) cache.current.dirty = true;
  });
  useEffect(
    () => () =>
      useObstacleMove.setState({
        hover: false,
        coversMarker: false,
        outcome: null,
      }),
    [shape.id]
  );

  useFrame(({ camera, size }) => {
    const state = cache.current;
    const ctx = state?.canvas.getContext("2d");
    if (!state || !ctx || !size.width || !size.height) return;
    const { canvas, ring } = state;
    const { width, height } = size;
    const now = performance.now();
    const store = useObstacleMove.getState();
    const reading = useHandleReading.getState();
    const { move } = store;
    const outcome =
      store.outcome &&
      now - store.outcome.at <
        (store.outcome.kind === "moved" ? MOVED_MS : CANCELLED_MS)
        ? store.outcome
        : null;

    const covered = (point: { x: number; y: number }) =>
      isCovered(
        gl.domElement,
        point.x,
        point.y,
        moveGripHitSize(isMobile) / 2 - 1
      );
    if (now - state.checkedAt > COVER_CHECK_MS) {
      state.checkedAt = now;
      // Panels can open and close without the camera moving.
      if (!move && (!state.grip || covered(state.grip))) state.dirty = true;
    }

    if (
      !state.dirty &&
      !outcome &&
      !state.outcome &&
      state.store === store &&
      state.reading === reading &&
      state.width === width &&
      state.height === height &&
      state.matrix.equals(camera.matrixWorldInverse) &&
      state.projection.equals(camera.projectionMatrix)
    )
      return;
    state.dirty = false;
    state.outcome = outcome;
    state.store = store;
    state.reading = reading;
    state.width = width;
    state.height = height;
    state.matrix.copy(camera.matrixWorldInverse);
    state.projection.copy(camera.projectionMatrix);

    const { x, y } = shape;
    const project = (wx: number, wy: number, wz: number) => {
      const v = state.point.set(wx, wy, wz).project(camera);
      return {
        x: ((v.x + 1) * width) / 2,
        y: ((1 - v.y) * height) / 2,
        z: v.z,
      };
    };
    const ground = (wx: number, wz: number) => project(wx, MOVE_PLANE_Y, wz);
    const turning =
      reading?.id === shape.id && reading.kind === "rotation"
        ? reading.value
        : shape.rotation;
    const radius = groundRingRadius(shape);
    ring.update(
      camera,
      width,
      height,
      x,
      y,
      getPreviewRotationGuideDegrees(shape) - shape.rotation,
      radius,
      turning
    );
    const center = { x: ring.center.x, y: ring.center.y, z: ring.center.z };
    const rim = Array.from({ length: 72 }, (_, i) => {
      const point = ring.project(i * 5);
      return { x: point.x, y: point.y };
    });
    const top = project(x, getShapeTopY(shape) + 0.35, y);

    // A drag owns the pointer, so nothing can get in its way.
    if (!move) {
      const rotate = gripHitBox(
        ring.grip.x - center.x,
        ring.grip.y - center.y,
        isMobile
      );
      const focalPx = (height * camera.projectionMatrix.elements[5]) / 2;
      const place = placeMoveGrip(
        {
          center,
          frame: size,
          touch: isMobile,
          rim,
          isCovered: covered,
          rotateGrip: {
            x: center.x + rotate.x,
            y: center.y + rotate.y,
            half: rotate.half,
          },
          handles: getHandleTargets(shape, camera, isMobile).map(
            ({ point, radius: hitRadius }) => {
              const screen = project(point.x, point.y, point.z);
              const depth = -point.applyMatrix4(camera.matrixWorldInverse).z;
              return {
                x: screen.x,
                y: screen.y,
                radius: depth > 0 ? (hitRadius * focalPx) / depth : 0,
              };
            }
          ),
        },
        state.spot
      );
      state.spot = place?.spot ?? null;
      state.grip = place;
      state.offset = place
        ? { x: place.x - center.x, y: place.y - center.y }
        : { x: 0, y: 0 };
    }
    const beside = state.spot !== null && state.spot !== "center";
    const grip = {
      x: center.x + state.offset.x,
      y: center.y + state.offset.y,
    };
    if (state.grip) state.grip = grip;
    const visible = !!move || (!!state.grip && !reading);
    const coversMarker =
      visible && Math.hypot(top.x - grip.x, top.y - grip.y) < 34;
    if (coversMarker !== store.coversMarker)
      useObstacleMove.setState({ coversMarker });
    if (store.hover && !state.grip) useObstacleMove.setState({ hover: false });

    canvas.hidden = !visible && !outcome;
    if (canvas.hidden) return;
    const ratio = Math.min(2, window.devicePixelRatio);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = ctx.lineJoin = "round";

    const fade = outcome
      ? Math.min(
          1,
          (outcome.at +
            (outcome.kind === "moved" ? MOVED_MS : CANCELLED_MS) -
            now) /
            FADE_MS
        )
      : 1;
    if (move?.dragging) {
      const reach = radius + 1.4;
      for (const [dx, dy, name] of [
        [1, 0, "X"],
        [0, 1, "Y"],
      ] as const) {
        const end = (distance: number) =>
          ground(x + dx * distance, y + dy * distance);
        const labels = [end(reach + 0.35), end(-reach - 0.35)];
        drawAxis(
          ctx,
          [end(-reach), end(reach)],
          name,
          labels.find(
            (p) =>
              p.x > 12 &&
              p.x < width - 12 &&
              p.y > 12 &&
              p.y < height - (compact ? 90 : 20)
          ) ?? labels[0],
          !!move.snap
        );
      }
    }
    const trail = move?.dragging
      ? move
      : outcome?.kind === "moved"
        ? outcome
        : null;
    if (trail) {
      const { start, position } = trail;
      drawMovePath(
        ctx,
        [
          ground(start.x, start.y),
          ground(position.x, start.y),
          ground(position.x, position.y),
        ],
        fade
      );
    }
    if (visible && beside) drawLeader(ctx, grip, center, !!move);
    if (visible)
      drawMoveGrip(ctx, grip, {
        touch: isMobile,
        hover: store.hover && !move,
        active: !!move,
      });
    if (move?.dragging && move.snap) drawSnapBrackets(ctx, grip, move.touch);

    if (!move?.dragging && !outcome) return;
    // Below the ring for a mouse, above the item and clear of a finger.
    const ringTop = Math.min(...rim.map((point) => point.y));
    const ringBottom = Math.max(...rim.map((point) => point.y));
    const above = Math.min(top.y, ringTop) - 34;
    const below = ringBottom + 40;
    const safeTop = compact ? (height > 600 ? 128 : 30) : 118;
    const safeBottom = height - (compact ? 96 : 28);
    const order =
      move?.touch || (!move && isMobile) ? [above, below] : [below, above];
    const readoutY =
      order.find(
        (value) =>
          value >= safeTop &&
          value <= safeBottom &&
          (!move || Math.abs(value - move.pointer.y) > 48)
      ) ?? Math.max(safeTop, Math.min(safeBottom, order[0]));
    const format = (meters: number, signed: boolean) =>
      formatMoveValue(meters, unitSystem, signed);
    drawReadout(
      ctx,
      move
        ? [
            { text: `\u0394X ${format(move.position.x - move.start.x, true)}` },
            { text: `\u0394Y ${format(move.position.y - move.start.y, true)}` },
            move.snap
              ? { text: t(move.snap), tone: "muted", icon: "snap" }
              : { text: t("free"), tone: "accent", icon: "free" },
          ]
        : outcome?.kind === "moved"
          ? [
              { text: `X ${format(outcome.position.x, false)}` },
              { text: `Y ${format(outcome.position.y, false)}` },
            ]
          : [{ text: t("cancelled") }],
      { x: center.x, y: readoutY },
      width,
      dark,
      fade
    );
  });

  const raycast: THREE.Object3D["raycast"] = function (raycaster, hits) {
    const state = cache.current;
    const { ray, camera } = raycaster;
    if (!group.current || !state?.grip || !camera) return;
    const point = ray.at(1, new THREE.Vector3());
    const { x, y } = point.clone().project(camera);
    const offset = Math.max(
      Math.abs(((1 + x) * state.width) / 2 - state.grip.x),
      Math.abs(((1 - y) * state.height) / 2 - state.grip.y)
    );
    if (offset > moveGripHitSize(isMobile) / 2) return;
    hits.push({ object: group.current, distance: 0, point });
  };

  return (
    <group
      ref={group}
      raycast={raycast}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        if (event.pointerType === "mouse")
          useObstacleMove.setState({ hover: true });
      }}
      onPointerOut={() => useObstacleMove.setState({ hover: false })}
      onPointerDown={press}
      onClick={(event) => event.stopPropagation()}
    />
  );
}

function createGripCache() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:absolute;inset:0;pointer-events:none;z-index:1";
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.moveGrip = "";
  return {
    canvas,
    matrix: new THREE.Matrix4(),
    projection: new THREE.Matrix4(),
    point: new THREE.Vector3(),
    ring: new RingProjection(),
    store: null as ReturnType<typeof useObstacleMove.getState> | null,
    reading: null as ReturnType<typeof useHandleReading.getState>,
    outcome: null as ReturnType<typeof useObstacleMove.getState>["outcome"],
    checkedAt: 0,
    spot: null as MoveGripSpot | null,
    grip: null as { x: number; y: number } | null,
    offset: { x: 0, y: 0 },
    dirty: true,
    width: 0,
    height: 0,
  };
}
