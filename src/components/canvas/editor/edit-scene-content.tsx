import { useTranslations } from "use-intl";
import { deriveTurns, isTurn } from "@/lib/track/turns";
import { raceLinePalette } from "@/lib/track/race-line-color";
import { Line as DreiLine } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { getPreviewRotationGuideDegrees } from "@/lib/track/orientation";
import {
  DEFAULT_POLYLINE_STROKE_WIDTH,
  POLYLINE_3D_HEIGHT_OFFSET,
} from "@/lib/track/constants";
import { getDiveGateVisualSpec } from "@/lib/track/elements/visual";
import { resolveDiveGateElevation } from "@/lib/track/render3d-layout";
import { useHandleReading, useHandleValue } from "@/store/handle-reading";
import { feetToMeters, formatHandleElevation } from "@/lib/track/units";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { SceneLabel } from "../preview3d/SceneLabel";
import { ROTATION_SNAP_STEP_DEG } from "../preview3d/math";
import type {
  DiveGateShape,
  FlagShape,
  GateShape,
  LadderShape,
  PolylineShape,
  TowerShape,
} from "@/lib/types";
import { useEditor } from "@/store/editor";
import {
  selectHoveredWaypoint,
  selectVertexSelection,
} from "@/store/selectors";

export function PolylineElevationHandles3D({
  isMobile,
  path,
  activeIndex,
  onDragStart,
}: {
  isMobile: boolean;
  path: PolylineShape;
  activeIndex: number | null;
  onDragStart: (
    event: ThreeEvent<PointerEvent>,
    index: number,
    approach?: boolean
  ) => void;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const palette = raceLinePalette(path);
  const selected = useEditor(selectVertexSelection);
  const inspectorHoveredIndex = useEditor((state) => {
    const waypoint = selectHoveredWaypoint(state);
    return waypoint?.shapeId === path.id ? waypoint.idx : null;
  });

  const turn = useMemo(
    () =>
      selected?.shapeId === path.id
        ? deriveTurns(path.points, path.closed)[selected.idx]
        : null,
    [selected, path]
  );
  const level = (turn?.center.z ?? 0) + POLYLINE_3D_HEIGHT_OFFSET;
  return (
    <group>
      {turn && (
        <>
          <DreiLine
            color="#2465f5"
            dashed
            dashSize={0.16}
            gapSize={0.12}
            raycast={() => null}
            points={Array.from(
              { length: 97 },
              (_, i): [number, number, number] => [
                turn.center.x + turn.radius * Math.cos((i * Math.PI) / 48),
                level,
                turn.center.y + turn.radius * Math.sin((i * Math.PI) / 48),
              ]
            )}
          />
          <DreiLine
            color="#2465f5"
            raycast={() => null}
            points={[
              [turn.center.x, level, turn.center.y],
              [turn.exit[0].x, level, turn.exit[0].y],
            ]}
          />
          {[turn.center, turn.entry[0], turn.exit[turn.exit.length - 1]].map(
            (p, i) => (
              <mesh key={i} raycast={() => null} position={[p.x, level, p.y]}>
                <sphereGeometry args={[0.085, 12, 8]} />
                <meshBasicMaterial color="#2465f5" />
              </mesh>
            )
          )}
        </>
      )}
      {path.leadIn?.points.slice(1, -1).map((point, i) => (
        <group
          key={"lead-" + i}
          position={[
            point.x,
            (point.z ?? 0) + POLYLINE_3D_HEIGHT_OFFSET,
            point.y,
          ]}
        >
          <mesh
            onPointerDown={(event) => onDragStart(event, i + 1, true)}
            onClick={(event) => event.stopPropagation()}
          >
            <sphereGeometry args={[isMobile ? 0.38 : 0.23, 12, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh raycast={() => null}>
            <sphereGeometry args={[0.14, 12, 8]} />
            <meshBasicMaterial color="#64748b" />
          </mesh>
        </group>
      ))}
      {path.points.map((point, index) => {
        const pointHeight = Math.max(point.z ?? 0, 0);
        const tint = palette(pointHeight);
        const isHighlighted =
          activeIndex === index ||
          inspectorHoveredIndex === index ||
          (selected?.shapeId === path.id && selected.idx === index);
        const isHovered = hoveredIndex === index;
        const tubeRadius = Math.max(
          0.02,
          (path.strokeWidth ?? DEFAULT_POLYLINE_STROKE_WIDTH) / 2
        );
        // Match thin routes without hiding their obstacles. Keep the existing
        // upper size and a small visible minimum; hit areas stay independent.
        const gripScale = Math.min(1, Math.max(0.25, tubeRadius / 0.16));
        const gripRadius =
          (isMobile
            ? isHighlighted
              ? 0.23
              : 0.2
            : isHighlighted
              ? 0.19
              : 0.16) * gripScale;
        const gripHeight =
          (isMobile
            ? isHighlighted
              ? 0.24
              : 0.2
            : isHighlighted
              ? 0.18
              : 0.15) * gripScale;

        const lineCenterY = pointHeight + POLYLINE_3D_HEIGHT_OFFSET;
        const lineTopY = lineCenterY + tubeRadius;
        const handleGap = (isMobile ? 0.04 : 0.025) * gripScale;
        const handleY = lineTopY + gripHeight / 2 + handleGap;
        const touchTargetRadius = isMobile ? 0.38 : gripRadius + 0.06;
        const touchTargetHeight = isMobile ? 0.58 : gripHeight;
        return (
          <group key={`${path.id}-elev-${index}`}>
            {(activeIndex === index ||
              (selected?.shapeId === path.id && selected.idx === index)) && (
              <>
                <DreiLine
                  points={[
                    [point.x, 0.01, point.y],
                    [point.x, lineCenterY, point.y],
                  ]}
                  color={tint}
                  lineWidth={1}
                  raycast={() => null}
                />
                <mesh
                  position={[point.x, 0.012, point.y]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  raycast={() => null}
                >
                  <circleGeometry args={[0.16, 24]} />
                  <meshBasicMaterial color={tint} transparent opacity={0.65} />
                </mesh>
              </>
            )}
            <mesh
              position={[point.x, handleY, point.y]}
              onPointerDown={(event) => onDragStart(event, index)}
              // R3F dispatches click separately after pointerup. Keep it
              // from reaching the track surface and clearing the waypoint.
              onClick={(event) => event.stopPropagation()}
              onPointerOver={() => setHoveredIndex(index)}
              onPointerOut={() =>
                setHoveredIndex((current) =>
                  current === index ? null : current
                )
              }
            >
              <cylinderGeometry
                args={[
                  touchTargetRadius,
                  touchTargetRadius,
                  touchTargetHeight,
                  24,
                ]}
              />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            <group position={[point.x, handleY, point.y]}>
              <mesh raycast={() => null}>
                {isTurn(point) ? (
                  <octahedronGeometry args={[gripRadius * 1.6]} />
                ) : (
                  <sphereGeometry args={[gripRadius, 20, 16]} />
                )}
                <meshBasicMaterial
                  color={isHighlighted ? tint : "#fff"}
                  toneMapped={false}
                />
              </mesh>
              <mesh raycast={() => null}>
                {isTurn(point) ? (
                  <octahedronGeometry args={[gripRadius * 1.35 * 1.6]} />
                ) : (
                  <sphereGeometry args={[gripRadius * 1.35, 20, 16]} />
                )}
                <meshBasicMaterial
                  color={isHighlighted ? "#fff" : tint}
                  side={THREE.BackSide}
                  toneMapped={false}
                />
              </mesh>
              {(isHighlighted || isHovered) && (
                <mesh raycast={() => null}>
                  <sphereGeometry args={[gripRadius * 2, 20, 16]} />
                  <meshBasicMaterial
                    color={tint}
                    transparent
                    opacity={0.22}
                    depthWrite={false}
                  />
                </mesh>
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
}

type HandleProps<T> = {
  shape: T;
  isMobile: boolean;
  isDragging: boolean;
  dark: boolean;
  hideLabel: boolean;
  onDragStart: (event: ThreeEvent<PointerEvent>) => void;
};
const rad = Math.PI / 180;
const blue = "#2699ff";
const amber = "#ffb020";
const violet = "#9966ff";
const orange = "#ff7823";

function Knob({
  color,
  label,
  labelSide = "below",
  dark,
  active,
  vertical = false,
  delta,
  shortcut,
  onDragStart,
  isMobile,
}: {
  color: string;
  label?: string;
  shortcut?: { key: string; active: boolean };
  active: boolean;
  dark: boolean;
  vertical?: boolean;
  delta?: number;
  labelSide?: "below" | "right" | "tilt";
  onDragStart: HandleProps<GateShape>["onDragStart"];
  isMobile: boolean;
}) {
  const [hover, setHover] = useState(false);
  const busy = useHandleReading((r) => r !== null);
  // A fixed screen silhouette keeps controls small up close. The hit sphere stays generous.
  const icon = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = vertical ? 96 : 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.roundRect(0, 0, 64, canvas.height, 32);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(7, 7, 50, canvas.height - 14, 25);
    ctx.fill();
    if (vertical) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(20, 48 + 10 * sign);
        ctx.lineTo(32, 48 + 22 * sign);
        ctx.lineTo(44, 48 + 10 * sign);
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [color, vertical]);
  useEffect(() => () => icon.dispose(), [icon]);
  const size = hover || active ? 0.021 : 0.018;
  return (
    <group>
      <sprite
        scale={[size, vertical ? size * 1.5 : size, 1]}
        raycast={() => null}
        renderOrder={2}
      >
        <spriteMaterial
          map={icon}
          sizeAttenuation={false}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <mesh
        onPointerDown={onDragStart}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
      >
        <sphereGeometry args={[isMobile ? 0.52 : 0.33, 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {label && (!busy || active) && (
        <SceneLabel
          dark={dark}
          delta={delta}
          shortcut={shortcut}
          handle={labelSide}
          position={[0, 0, 0]}
          width={delta ? 358 : vertical ? 252 : 184}
          label={label}
        />
      )}
    </group>
  );
}

// A single texture keeps the six scale labels aligned without six text sprites.
function StaffScale({ dark, imperial }: { dark: boolean; imperial: boolean }) {
  const step = imperial ? feetToMeters(3) : 1;
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 1104;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = dark ? "#cbd5e1" : "#334155";
    ctx.font = "500 53px sans-serif";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= 5; i++) {
      const y = 1052 - i * 200;
      ctx.fillRect(0, y - 2, 28, 4);
      ctx.fillText(String(i * (imperial ? 3 : 1)), 40, y);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [dark, imperial]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0.32 * step, 2.5 * step, 0]} raycast={() => null}>
      <planeGeometry args={[0.64 * step, 5.52 * step]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

export function ObstacleElevationHandle3D({
  shape,
  isMobile,
  isDragging,
  onDragStart,
  dark,
  hideLabel,
}: HandleProps<LadderShape | TowerShape | DiveGateShape>) {
  const variant =
    shape.kind === "divegate" ? getDiveGateVisualSpec(shape)?.variant : null;
  const initial =
    shape.kind === "divegate"
      ? resolveDiveGateElevation(
          shape.elevation,
          variant === "arch" || variant === "launch" ? variant : "generic"
        )
      : (shape.elevation ?? 0);
  const height = useHandleValue(shape.id, "elevation", initial);
  const { unitSystem } = useMeasurementUnitSystem();
  const x = (shape.width ?? 2.8) / 2 + 1.35;
  const staff = useRef<THREE.Group>(null);
  // Keep the ruler on the screen-right side as the camera orbits or the gate turns.
  useFrame(({ camera }) => {
    if (!staff.current) return;
    const basis = camera.matrixWorld.elements;
    const angle = Math.atan2(-basis[2], basis[0]);
    if (staff.current.rotation.y !== angle) staff.current.rotation.y = angle;
  });
  const guide = useMemo(
    () => [new THREE.Vector3(), new THREE.Vector3(-x, 0, 0)],
    [x]
  );
  return (
    <group ref={staff} position={[shape.x, 0, shape.y]}>
      <group position={[x, 0, 0]}>
        <mesh position={[0, 2.5, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 5, 8]} />
          <meshBasicMaterial
            color={dark ? "#94a3b8" : "#475569"}
            transparent
            opacity={0.65}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, height / 2, 0]} scale={[1, height, 1]}>
          <cylinderGeometry args={[0.025, 0.025, 1, 8]} />
          <meshBasicMaterial color={violet} toneMapped={false} />
        </mesh>
        <StaffScale dark={dark} imperial={unitSystem === "imperial"} />
        <group position={[0, height, 0]}>
          <DreiLine
            points={guide}
            color={violet}
            dashed
            dashSize={0.12}
            gapSize={0.08}
            lineWidth={1}
          />
          <Knob
            dark={dark}
            active={isDragging}
            vertical
            labelSide="right"
            color={violet}
            isMobile={isMobile}
            onDragStart={onDragStart}
            label={
              hideLabel ? undefined : formatHandleElevation(height, unitSystem)
            }
          />
        </group>
      </group>
    </group>
  );
}

// Reuse the same ring buffer for every heading, including Shift drags.
function Sweep({ radius, delta }: { radius: number; delta: number }) {
  const arc = useRef<THREE.RingGeometry>(null);
  useLayoutEffect(() => {
    arc.current?.setDrawRange(0, 6 * Math.round(Math.abs(delta)));
  }, [delta]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale-x={delta > 0 ? -1 : 1}>
        <ringGeometry ref={arc} args={[0, radius, 360, 1, -Math.PI / 2]} />
        <meshBasicMaterial
          color={amber}
          transparent
          opacity={0.23}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <group rotation={[0, -delta * rad, 0]}>
        <mesh position={[0, 0, radius / 2]}>
          <boxGeometry args={[0.024, 0.01, radius]} />
          <meshBasicMaterial color={amber} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[0, 0.04, radius]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.115, 0.028, 8, 24]} />
        <meshBasicMaterial color={amber} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function GateRotateHandle3D({
  shape,
  isMobile,
  isDragging,
  onDragStart,
  dark,
  hideLabel,
}: HandleProps<
  GateShape | LadderShape | TowerShape | DiveGateShape | FlagShape
>) {
  const t = useTranslations("editor.rotationHandle");
  const [hovered, setHovered] = useState(false);
  const fine = useHandleReading((r) => r?.id === shape.id && r.fine);
  const hint = !hideLabel && (isDragging ? fine && !isMobile : hovered);
  const radius = Math.max(
    1.7,
    shape.kind === "flag"
      ? (shape.poleHeight ?? 3.5) * 0.22
      : (shape.width ?? 2.8) / 2 + 0.85
  );
  const rotation = useHandleValue(shape.id, "rotation", shape.rotation);
  const offset = getPreviewRotationGuideDegrees(shape) - shape.rotation;
  const delta = Math.round(((rotation - shape.rotation + 540) % 360) - 180);
  // The surface can be dark even in light mode. Outline the ring and ticks in screen pixels.
  const strokeWidth = hovered || isDragging ? 2.5 : 1.8;
  const compass = useMemo(() => {
    const point = (angle: number, r: number) =>
      new THREE.Vector3(
        Math.sin(angle * rad) * r,
        0,
        Math.cos(angle * rad) * r
      );
    const points: THREE.Vector3[] = [];
    for (let a = 0; a < 360; a += 3)
      points.push(point(a, radius), point(a + 3, radius));
    for (let a = 0; a < 360; a += ROTATION_SNAP_STEP_DEG) {
      const length = a % 90 === 0 ? 0.3 : a % 45 === 0 ? 0.19 : 0.095;
      points.push(point(a, radius - length), point(a, radius));
    }
    return points;
  }, [radius]);
  const hit = isMobile ? 0.65 : 0.45;
  const color = isDragging ? amber : blue;
  const label = rotation + "°";
  return (
    <group
      onPointerOver={(e) => setHovered(e.pointerType === "mouse")}
      onPointerOut={() => setHovered(false)}
      position={[shape.x, 0.075, shape.y]}
      rotation={[0, -offset * rad, 0]}
    >
      <DreiLine
        points={compass}
        segments
        renderOrder={1}
        lineWidth={strokeWidth + 2}
        color="#0f172a"
        transparent
        opacity={0.85}
        depthWrite={false}
        toneMapped={false}
        raycast={() => null}
      />
      <DreiLine
        points={compass}
        segments
        renderOrder={1.5}
        lineWidth={strokeWidth}
        color="#f8fafc"
        transparent
        depthWrite={false}
        toneMapped={false}
        raycast={() => null}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} onPointerDown={onDragStart}>
        <ringGeometry args={[radius - hit, radius + hit, 72]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {isDragging && (
        <group
          rotation={[0, -shape.rotation * rad, 0]}
          position={[0, 0.015, 0]}
        >
          <Sweep radius={radius} delta={delta} />
        </group>
      )}
      <group rotation={[0, -rotation * rad, 0]}>
        <mesh onPointerDown={onDragStart}>
          <boxGeometry args={[0.058, 0.018, radius * 1.12]} />
          <meshBasicMaterial color={blue} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, radius * 0.56]}>
          <coneGeometry args={[0.12, 0.29, 12]} />
          <meshBasicMaterial color={blue} toneMapped={false} />
        </mesh>
        <group position={[0, 0.06, radius]}>
          <Knob
            dark={dark}
            active={isDragging}
            isMobile={isMobile}
            color={color}
            onDragStart={onDragStart}
            delta={isDragging ? delta : undefined}
            shortcut={hint ? { key: t("shiftKey"), active: !!fine } : undefined}
            label={hideLabel ? undefined : label}
          />
        </group>
      </group>
    </group>
  );
}

export function DiveGateTiltHandle3D({
  shape,
  isMobile,
  isDragging,
  onDragStart,
  dark,
  hideLabel,
}: HandleProps<DiveGateShape>) {
  const tilt = useHandleValue(shape.id, "tilt", shape.tilt ?? 0);
  const rotation = useHandleValue(shape.id, "rotation", shape.rotation);
  const elevation = useHandleValue(shape.id, "elevation", shape.elevation ?? 3);
  const radius = (shape.width ?? 2.8) / 2;
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        Array.from({ length: 23 }, (_, i) => {
          const t = (i * Math.PI) / 44;
          return new THREE.Vector3(
            0,
            radius * Math.sin(t),
            -radius * Math.cos(t)
          );
        })
      ),
    [radius]
  );
  return (
    <group
      position={[shape.x, elevation, shape.y]}
      rotation={[0, -rotation * rad, 0]}
    >
      <group position={[radius + 0.68, 0, 0]}>
        <mesh>
          <tubeGeometry args={[curve, 22, 0.022, 8, false]} />
          <meshBasicMaterial color={orange} toneMapped={false} />
        </mesh>
        <mesh onPointerDown={onDragStart}>
          <tubeGeometry args={[curve, 22, isMobile ? 0.55 : 0.42, 6, false]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <group
          position={[
            0,
            radius * Math.sin(tilt * rad),
            -radius * Math.cos(tilt * rad),
          ]}
        >
          <Knob
            dark={dark}
            active={isDragging}
            labelSide="tilt"
            color={orange}
            onDragStart={onDragStart}
            isMobile={isMobile}
            label={hideLabel ? undefined : tilt + "°"}
          />
        </group>
      </group>
    </group>
  );
}
