import { Line } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { getPreviewRotationGuideDegrees } from "@/lib/track/orientation";
import type {
  GateShape,
  LadderShape,
  TowerShape,
  DiveGateShape,
  FlagShape,
} from "@/lib/types";
import { useHandleReading, useRotationHint } from "@/store/handle-reading";
import {
  drawRotationDial,
  footprintRadius,
  ringRadiusPx,
  rotationDelta,
} from "./rotation-ring-display";

import { RingProjection } from "./rotation-ring-projection";

const circle = Array.from(
  { length: 129 },
  (_, i) =>
    new THREE.Vector3(
      Math.sin((i * Math.PI) / 64),
      0,
      Math.cos((i * Math.PI) / 64)
    )
);
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.075);
const noHit = () => null;

type Props = {
  shape: GateShape | LadderShape | TowerShape | DiveGateShape | FlagShape;
  isMobile: boolean;
  isDragging: boolean;
  initialRotation?: number;
  dark: boolean;
  hideLabel: boolean;
  onDragStart: (event: ThreeEvent<PointerEvent>) => void;
};

function approach(value: number, target: boolean, step: number) {
  return target ? Math.min(1, value + step) : Math.max(0, value - step);
}

export function GateRotateHandle3D({
  shape,
  isMobile,
  isDragging,
  initialRotation = shape.rotation,
  onDragStart,
  dark,
  hideLabel,
}: Props) {
  const { id, x, y, rotation } = shape;
  // Sample at high resolution so minimum stroke widths do not inflate metres.
  const footprint = footprintRadius(shape, 100) / 100;
  const offset = getPreviewRotationGuideDegrees(shape) - rotation;
  const group = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);

  const [mouseDrag, setMouseDrag] = useState(false);
  const showHint = !hideLabel && (isDragging ? mouseDrag : hover);
  useEffect(() => {
    if (!showHint) return;
    useRotationHint.setState(id, true);
    return () => {
      if (useRotationHint.getState() === id)
        useRotationHint.setState(null, true);
    };
  }, [id, showHint]);
  const reduced = useReducedMotion();
  const gl = useThree((s) => s.gl);
  const touch = hideLabel || isMobile;
  // Screen-space artwork is separate from the depth-tested line. A small idle
  // surface grows only for the active dial. No GPU texture uploads during drag.
  const cache = useRef<ReturnType<typeof createDialCache> | null>(null);
  useLayoutEffect(() => {
    const state = createDialCache();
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
  useFrame(({ camera, size }, dt) => {
    const state = cache.current;
    if (!group.current || !state) return;
    const { canvas, dial } = state;
    const reading = useHandleReading.getState();
    const active = reading?.id === id && reading.kind === "rotation";
    const heading = active ? reading.value : rotation;
    const fine = active && !!reading.fine;
    const over = hover && !reading;
    const step = reduced ? 1 : dt / 0.095;
    const detail = approach(state.detail, over || active, step);
    const band = approach(state.band, active, step);
    const chevrons = approach(state.chevrons, touch || over, step);
    if (
      !state.dirty &&
      state.heading === heading &&
      state.fine === fine &&
      state.detail === detail &&
      state.band === band &&
      state.chevrons === chevrons &&
      state.width === size.width &&
      state.height === size.height &&
      state.matrix.equals(camera.matrixWorldInverse) &&
      state.projection.equals(camera.projectionMatrix)
    )
      return;
    state.matrix.copy(camera.matrixWorldInverse);
    state.projection.copy(camera.projectionMatrix);
    state.width = size.width;
    state.height = size.height;
    state.dirty = false;
    state.heading = heading;
    state.fine = fine;
    state.detail = detail;
    state.band = band;
    state.chevrons = chevrons;
    if (active) state.delta = rotationDelta(initialRotation, heading);
    const depth = -state.point.set(x, 0.075, y).applyMatrix4(state.matrix).z;
    if (depth <= 0 || !size.height) {
      canvas.hidden = true;
      dial.radius = 0;
      return;
    }
    const pixels =
      (size.height * camera.projectionMatrix.elements[5]) / (2 * depth);
    const radius = ringRadiusPx(footprint * pixels, touch) / pixels;
    group.current.scale.setScalar(radius);
    dial.update(camera, size.width, size.height, x, y, offset, radius, heading);

    const { grip, center } = dial;
    const span = detail
      ? Math.min(
          Math.ceil((radius * pixels) / 32) * 64 + 320,
          2 * Math.max(size.width, size.height)
        )
      : 104;
    const anchor = detail ? center : grip;
    const left = Math.round(anchor.x - span / 2),
      top = Math.round(anchor.y - span / 2);
    canvas.hidden =
      grip.z > 1 ||
      grip.z < -1 ||
      left > size.width ||
      top > size.height ||
      left + span < 0 ||
      top + span < 0;
    if (canvas.hidden) return;
    const resolution = Math.min(2, window.devicePixelRatio);
    const dimension = Math.round(span * resolution);
    if (canvas.width !== dimension) {
      canvas.width = canvas.height = dimension;
      canvas.style.width = canvas.style.height = span + "px";
    }
    canvas.style.transform = "translate(" + left + "px," + top + "px)";
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
    ctx.clearRect(0, 0, span, span);
    ctx.translate(-left, -top);
    drawRotationDial(ctx, dial, {
      heading,
      delta: state.delta,
      dragging: active,
      fine,
      touch,
      hideLabel,
      dark,
      detail,
      band,
      chevrons,
    });
  });
  const raycast: THREE.Object3D["raycast"] = function (raycaster, hits) {
    const state = cache.current;
    if (!state?.dial.radius || !group.current) return;
    const { canvas, dial } = state;
    const { ray, camera } = raycaster;
    if (!camera) return;
    const pt = ray.at(1, state.point).project(camera);
    const px = ((1 + pt.x) * state.width) / 2,
      py = ((1 - pt.y) * state.height) / 2;
    const gripHit = !canvas.hidden && dial.hitsGrip(px, py, touch);
    const ground = ray.intersectPlane(floor, pt);
    if (!gripHit) {
      if (!ground) return;
      const dx = ground.x - x,
        dz = ground.z - y;
      const ratio = dial.radius / Math.hypot(dx, dz);
      if (!Number.isFinite(ratio)) return;
      ground.set(x + dx * ratio, 0.075, y + dz * ratio).project(camera);
      if (
        Math.hypot(
          px - ((1 + ground.x) * state.width) / 2,
          py - ((1 - ground.y) * state.height) / 2
        ) > (touch ? 13 : 8)
      )
        return;
      ground.unproject(camera);
    }
    if (!ground) ray.at(1, pt);
    // Only the grip takes priority over an obstacle in front of it.
    hits.push({
      object: group.current,
      distance: gripHit ? 0 : pt.distanceTo(ray.origin),
      point: pt.clone(),
    });
  };
  const bright = hover || isDragging;
  return (
    <group
      ref={group}
      position={[x, 0.075, y]}
      raycast={raycast}
      onPointerOver={(e) => {
        setHover(e.pointerType === "mouse");
      }}
      onPointerOut={() => setHover(false)}
      onPointerDown={(e) => {
        setMouseDrag(e.pointerType === "mouse");
        onDragStart(e);
      }}
    >
      <Line
        points={circle}
        color="#f8fafc"
        transparent
        opacity={0.24}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        lineWidth={2}
        renderOrder={1}
        raycast={noHit}
      />
      <Line
        points={circle}
        color="#0f172a"
        transparent
        opacity={bright ? 0.9 : 0.7}
        depthWrite={false}
        toneMapped={false}
        lineWidth={bright ? 4 : 3.3}
        renderOrder={1.1}
        raycast={noHit}
      />
      <Line
        points={circle}
        color="#f8fafc"
        transparent
        opacity={bright ? 1 : 0.86}
        depthWrite={false}
        toneMapped={false}
        lineWidth={bright ? 2 : 1.4}
        renderOrder={1.5}
        raycast={noHit}
      />
    </group>
  );
}

function createDialCache() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;top:0;left:0;pointer-events:none";
  canvas.setAttribute("aria-hidden", "true");
  return {
    canvas,
    matrix: new THREE.Matrix4(),
    projection: new THREE.Matrix4(),
    point: new THREE.Vector3(),
    dial: new RingProjection(),
    dirty: true,
    width: 0,
    height: 0,
    detail: 0,
    band: 0,
    chevrons: 0,
    heading: 0,
    delta: 0,
    fine: false,
  };
}
