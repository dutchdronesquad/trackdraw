import { isSiteFence } from "@/lib/track/site-fence";
import { Plant3D } from "./Plant3D";
import type { PlantShape } from "@/lib/types";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import { getTowerTopY, Tower3D } from "./Tower3D";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useRef, type Ref, type RefObject } from "react";
import * as THREE from "three";
import type { Scene3DTheme } from "@/components/canvas/preview3d/theme";
import {
  getMultiGpDiveGateArchTopY,
  getMultiGpLaunchGateTopY,
  getLadderRenderedHeight,
  getPvcSetGate3DParts,
  resolveDiveGateElevation,
} from "@/lib/track/render3d-layout";
import {
  getDiveGateVisualSpec,
  getGateVisualSpec,
  getLadderVisualSpec,
} from "@/lib/track/elements/visual";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import type {
  GymShape,
  BarrierShape,
  ConeShape,
  DiveGateShape,
  FlagShape,
  GateShape,
  LabelShape,
  LadderShape,
  PolylineShape,
  Shape,
  ShapeKind,
  TowerShape,
  TunnelShape,
} from "@/lib/types";
import { assertNever } from "@/lib/utils";
import { GymEquipment3D } from "./GymEquipment3D";
import { Barrier3D, getBarrierTopY } from "./Barrier3D";
import { Gate3D } from "./Gate3D";
import { Ladder3D } from "./Ladder3D";
import { Flag3D } from "./Flag3D";
import { Cone3D } from "./Cone3D";
import { Label3D } from "./Label3D";
import { StartFinish3D } from "./StartFinish3D";
import { DiveGate3D } from "./DiveGate3D";
import { Tunnel3D } from "./Tunnel3D";
import { getTunnelLayout } from "@trackdraw/schema/geometry/tunnel";
import { RaceLine3D, getPolylineTubeRadius } from "./RaceLine3D";

const SELECTION_MARKER_MARGIN = 0.35;

function getPolylineTopY(shape: PolylineShape): number {
  const maxPointZ = shape.points.reduce(
    (maxZ, point) => Math.max(maxZ, point.z ?? 0),
    0
  );
  return (
    Math.max(maxPointZ, 0) +
    POLYLINE_3D_HEIGHT_OFFSET +
    getPolylineTubeRadius(shape)
  );
}

function getDiveGateTopY(shape: DiveGateShape): number {
  const visual = getDiveGateVisualSpec(shape);
  if (visual?.variant === "arch") {
    return getMultiGpDiveGateArchTopY(shape.elevation);
  }
  if (visual?.variant === "launch") {
    return getMultiGpLaunchGateTopY(shape.elevation);
  }

  const tiltRad = ((shape.tilt ?? 0) * Math.PI) / 180;
  return (
    resolveDiveGateElevation(shape.elevation, "generic") +
    ((shape.width ?? 2.8) / 2) * Math.sin(tiltRad)
  );
}

const shapeTopYDispatch: Record<ShapeKind, (shape: Shape) => number> = {
  gate: (shape) => {
    const s = shape as GateShape;
    const gateVisual = getGateVisualSpec(s);
    const openingH = s.height ?? 2;
    if (gateVisual.variant === "panel-frame") {
      return openingH + gateVisual.panels.top.heightMeters;
    }
    if (gateVisual.variant === "pvc-set") {
      return getPvcSetGate3DParts(s, gateVisual).topY;
    }
    return openingH;
  },
  tower: (shape) => getTowerTopY(shape as TowerShape),
  flag: (shape) => Math.max((shape as FlagShape).poleHeight ?? 3.5, 0.5),
  cone: (shape) => {
    const radius = (shape as ConeShape).radius ?? 0.2;
    return Math.max(radius * 1.15, 0.1);
  },
  label: (shape) => ((shape as LabelShape).project ? 0.1 : 2.8),
  polyline: (shape) => getPolylineTopY(shape as PolylineShape),
  startfinish: () => 0.1,
  ladder: (shape) => {
    const s = shape as LadderShape;
    const ladderVisual = getLadderVisualSpec(s);
    return Math.max(
      getLadderRenderedHeight(
        s,
        ladderVisual?.variant === "panel-frame" ? ladderVisual : null
      ) + (s.elevation ?? 0),
      0.5
    );
  },
  divegate: (shape) => Math.max(getDiveGateTopY(shape as DiveGateShape), 0.5),
  tree: (shape) => (shape as PlantShape).height,
  hedge: (shape) => (shape as PlantShape).height,
  gymbench: (shape) => (shape as GymShape).height,
  vaultingbox: (shape) => (shape as GymShape).height,
  barrier: (shape) => getBarrierTopY(shape as BarrierShape),
  tunnel: (shape) => getTunnelLayout(shape as TunnelShape).topY,
};

export function getShapeTopY(shape: Shape): number {
  if (shape.kind === "gate" && shape.frameProfile)
    return getFrameGateLayout(shape).topY;
  return shapeTopYDispatch[shape.kind](shape);
}

function SelectionMarker3D({ shape }: { shape: Shape }) {
  const pulse = useRef(0);
  const meshRef = useRef<THREE.Mesh>(null);

  const markerY = getShapeTopY(shape) + SELECTION_MARKER_MARGIN;

  useFrame((_, delta) => {
    pulse.current += delta * 3.4;
    if (!meshRef.current) return;
    const scale = 1 + Math.sin(pulse.current) * 0.08;
    meshRef.current.scale.setScalar(scale);
  });

  return (
    <mesh ref={meshRef} position={[shape.x, markerY, shape.y]} renderOrder={10}>
      <sphereGeometry args={[0.12, 18, 18]} />
      <meshBasicMaterial
        color="#60a5fa"
        transparent
        opacity={0.95}
        depthWrite={false}
      />
    </mesh>
  );
}

function Shape3D({
  isSelected,
  onSelect,
  shape,
  outerRef,
  tiltDragRef,
  elevationOverrideRef,
  theme,
}: {
  isSelected: boolean;
  onSelect: (event: ThreeEvent<MouseEvent>, shapeId: string) => void;
  shape: Shape;
  outerRef?: Ref<THREE.Group>;
  tiltDragRef?: RefObject<number | null>;
  elevationOverrideRef?: RefObject<number | null>;
  theme: Scene3DTheme;
}) {
  switch (shape.kind) {
    case "gate":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Gate3D shape={shape} selected={isSelected} outerRef={outerRef} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "tower":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Tower3D
            shape={shape}
            selected={isSelected}
            outerRef={outerRef}
            elevationOverrideRef={elevationOverrideRef}
          />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "flag":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Flag3D shape={shape} selected={isSelected} outerRef={outerRef} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "cone":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Cone3D shape={shape} selected={isSelected} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "label":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Label3D shape={shape} selected={isSelected} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "polyline":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <RaceLine3D shape={shape} theme={theme} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "startfinish":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <StartFinish3D shape={shape} selected={isSelected} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "ladder":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Ladder3D
            shape={shape}
            selected={isSelected}
            outerRef={outerRef}
            elevationOverrideRef={elevationOverrideRef}
          />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "divegate":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <DiveGate3D
            shape={shape}
            selected={isSelected}
            outerRef={outerRef}
            tiltDragRef={tiltDragRef}
            elevationOverrideRef={elevationOverrideRef}
          />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "tree":
    case "hedge":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Plant3D shape={shape} selected={isSelected} outerRef={outerRef} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "gymbench":
    case "vaultingbox":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <GymEquipment3D
            shape={shape}
            selected={isSelected}
            outerRef={outerRef}
          />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "barrier":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Barrier3D shape={shape} selected={isSelected} />
          {/* Invisible hit plane so clicks anywhere on the barrier face register,
              even between the thin wires of net/fence variants */}
          <mesh
            visible={!isSiteFence(shape)}
            position={[shape.x, shape.height / 2, shape.y]}
            rotation={[0, (-shape.rotation * Math.PI) / 180, 0]}
          >
            <planeGeometry args={[shape.width, shape.height]} />
            <meshBasicMaterial
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    case "tunnel":
      return (
        <group onClick={(event) => onSelect(event, shape.id)}>
          <Tunnel3D shape={shape} selected={isSelected} outerRef={outerRef} />
          {isSelected && <SelectionMarker3D shape={shape} />}
        </group>
      );
    default:
      return assertNever(shape);
  }
}

export const MemoShape3D = memo(
  Shape3D,
  (prev, next) =>
    prev.shape === next.shape &&
    prev.isSelected === next.isSelected &&
    prev.onSelect === next.onSelect &&
    prev.outerRef === next.outerRef &&
    prev.tiltDragRef === next.tiltDragRef &&
    prev.elevationOverrideRef === next.elevationOverrideRef &&
    prev.theme === next.theme
);
