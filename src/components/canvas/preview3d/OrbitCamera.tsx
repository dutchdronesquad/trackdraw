import { useEditor } from "@/store/editor";
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  fitPerspectiveBounds,
  PRESENTATION_FOV,
  type CameraFrame,
} from "@/lib/track/camera-framing";
import { updateOrbitClipping } from "./orbit-clipping";
import type { Shape } from "@/lib/types";
import { getCourseFramingBounds, getItemFramingBounds } from "./framing-bounds";
import {
  clampOrbitTargetAboveGround,
  ORBIT_MAX_POLAR_ANGLE,
  WheelBridge,
} from "./shared-scene";

export type CameraView = "top";
/** A place on the course and the side to look at it from. */
export type CameraSpot = { bounds?: THREE.Box3; direction?: THREE.Vector3 };
export type FrameTrack = (
  itemId?: string,
  view?: CameraView,
  spot?: CameraSpot
) => void;

// Straight down with a sliver of tilt, so the orbit keeps a stable heading and
// the field reads like the 2D plan (far side at the top).
const TOP_DIRECTION = new THREE.Vector3(0, 1, 0.002).normalize();

type Framing = { itemId?: string; view?: CameraView; spot?: CameraSpot };

type Transition = {
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  start: THREE.Spherical;
  end: THREE.Spherical;
  elapsed: number;
};

const MIN_DISTANCE = 1;
const TRANSITION_SECONDS = 0.55;

function saveOrbitFrame(
  savedFrame: RefObject<CameraFrame | null>,
  position: THREE.Vector3,
  target: THREE.Vector3
) {
  if (savedFrame.current) {
    savedFrame.current.position.copy(position);
    savedFrame.current.target.copy(target);
  } else {
    savedFrame.current = { position: position.clone(), target: target.clone() };
  }
}

export function OrbitCamera({
  active,
  enabled,
  field,
  frameRef,
  isTouchDevice,
  mobileLayout,
  coveredBottom = 0,
  orbitControlsRef,
  savedFrame,
  takeoverRef,
  shapes,
}: {
  active: boolean;
  enabled: boolean;
  field: { width: number; height: number };
  frameRef: RefObject<FrameTrack | null>;
  isTouchDevice: boolean;
  mobileLayout: boolean;
  /** Height of a sheet over the lower part of the canvas. */
  coveredBottom?: number;
  orbitControlsRef: RefObject<OrbitControlsImpl | null>;
  savedFrame: RefObject<CameraFrame | null>;
  /** A pose from another camera, adopted in place once this one is enabled. */
  takeoverRef?: RefObject<CameraFrame | null>;
  shapes: readonly Shape[];
}) {
  const { camera, gl, scene, size } = useThree();
  const venueId = useEditor((s) =>
    s.track.design.location
      ? `${s.track.design.id}:${s.track.design.location.id}`
      : undefined
  );
  const location = useEditor((s) => s.track.design.location?.id);
  const previousVenue = useRef(venueId);
  const bounds = useMemo(
    () => getCourseFramingBounds(shapes, field, location),
    [shapes, field, location]
  );
  const range = useMemo(
    () => ({
      center: bounds.getCenter(new THREE.Vector3()),
      radius: bounds.getSize(new THREE.Vector3()).length() / 2,
    }),
    [bounds]
  );
  const maxDistance = Math.max(
    120,
    range.radius * 8,
    field.width * 3,
    field.height * 3
  );
  const transition = useRef<Transition | null>(null);
  const wheelDistance = useRef<number | null>(null);
  const frameSize = useRef("");
  const viewport = [size.width, size.height, mobileLayout].join(":");
  const lastFraming = useRef<Framing | null>({});
  const restored = useRef(false);
  /** Asked for while the 3D view was still hidden. */
  const waiting = useRef<Framing | null>(null);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const spherical = useMemo(() => new THREE.Spherical(), []);

  function targetFrame(itemId?: string, view?: CameraView, spot?: CameraSpot) {
    const shape =
      itemId === undefined
        ? undefined
        : shapes.find((item) => item.id === itemId);
    const itemBounds = shape && getItemFramingBounds(shape);
    const targetBounds = (
      spot?.bounds ??
      (itemBounds && !itemBounds.isEmpty() ? itemBounds : bounds)
    ).clone();
    targetBounds.max.y = Math.max(targetBounds.max.y, -targetBounds.min.y);
    // Canvas size already excludes adjoining panels. Reserve bands for the
    // overlapping hint, view controls and fixed mobile navigation.
    const verticalInset = Math.max(mobileLayout ? 82 : 52, coveredBottom + 12);
    const visibleHeight = 1 - 2 * Math.min(verticalInset / size.height, 0.38);
    const visibleWidth = 1 - 2 * Math.min(12 / size.width, 0.15);
    return fitPerspectiveBounds(
      targetBounds,
      {
        fov: PRESENTATION_FOV,
        aspect: size.width / size.height,
      },
      {
        visibleWidth,
        visibleHeight,
        ...(view === "top" ? { direction: TOP_DIRECTION } : {}),
        ...(spot?.direction ? { direction: spot.direction } : {}),
      }
    );
  }

  function applyFrame(frame: CameraFrame, controls: OrbitControlsImpl) {
    controls.maxDistance = Math.max(
      maxDistance,
      controls.target.distanceTo(camera.position),
      frame.position.distanceTo(frame.target)
    );
    camera.position.copy(frame.position);
    controls.target.copy(frame.target);
    controls.update();
  }

  const frame: FrameTrack = (itemId, view, spot) => {
    const controls = orbitControlsRef.current;
    if (!active) waiting.current = { itemId, view, spot };
    if (!controls?.enabled || !active || !size.width || !size.height) return;
    lastFraming.current = { itemId, view, spot };
    wheelDistance.current = null;
    // Consume the previous drag's damping before taking ownership of the pose.
    const startPosition = camera.position.clone();
    const startTarget = controls.target.clone();
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    camera.position.copy(startPosition);
    controls.target.copy(startTarget);
    const goal = targetFrame(itemId, view, spot);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      transition.current = null;
      applyFrame(goal, controls);
      return;
    }

    const start = new THREE.Spherical().setFromVector3(
      offset.subVectors(camera.position, controls.target)
    );
    const end = new THREE.Spherical().setFromVector3(
      offset.subVectors(goal.position, goal.target)
    );
    controls.maxDistance = Math.max(controls.maxDistance, end.radius);
    end.theta =
      start.theta +
      THREE.MathUtils.euclideanModulo(
        end.theta - start.theta + Math.PI,
        2 * Math.PI
      ) -
      Math.PI;
    transition.current = {
      startTarget,
      endTarget: goal.target,
      start,
      end,
      elapsed: 0,
    };
  };
  useImperativeHandle(frameRef, () => frame);

  useEffect(() => {
    const element = gl.domElement;
    const interrupt = (event: Event) => {
      if (!orbitControlsRef.current?.enabled) return;
      if (event.type === "pointerdown") wheelDistance.current = null;
      transition.current = null;
      lastFraming.current = null;
    };
    element.addEventListener("pointerdown", interrupt, true);
    element.addEventListener("wheel", interrupt, true);
    element.addEventListener("gesturestart", interrupt, true);
    return () => {
      element.removeEventListener("pointerdown", interrupt, true);
      element.removeEventListener("wheel", interrupt, true);
      element.removeEventListener("gesturestart", interrupt, true);
    };
  }, [gl, orbitControlsRef]);

  useFrame((_, delta) => {
    const controls = orbitControlsRef.current;
    if (
      !(camera instanceof THREE.PerspectiveCamera) ||
      !controls ||
      !active ||
      !size.width ||
      !size.height
    )
      return;
    if (!enabled) transition.current = null;

    if (enabled && previousVenue.current !== venueId) {
      previousVenue.current = venueId;
      frameSize.current = "";
      lastFraming.current = {};
      wheelDistance.current = null;
      restored.current = true;
    }
    if (enabled && takeoverRef?.current) {
      transition.current = null;
      wheelDistance.current = null;
      applyFrame(takeoverRef.current, controls);
      takeoverRef.current = null;
      lastFraming.current = null;
    } else if (enabled && !restored.current && savedFrame.current) {
      applyFrame(savedFrame.current, controls);
      lastFraming.current = null;
    } else if (
      enabled &&
      frameSize.current !== viewport &&
      lastFraming.current
    ) {
      transition.current = null;
      wheelDistance.current = null;
      applyFrame(
        targetFrame(
          lastFraming.current.itemId,
          lastFraming.current.view,
          lastFraming.current.spot
        ),
        controls
      );
    }
    if (enabled) {
      restored.current = true;
      frameSize.current = viewport;
      if (waiting.current) {
        const { itemId, view, spot } = waiting.current;
        waiting.current = null;
        frame(itemId, view, spot);
      }
    }

    const motion = transition.current;
    if (motion) {
      motion.elapsed = Math.min(TRANSITION_SECONDS, motion.elapsed + delta);
      const progress = motion.elapsed / TRANSITION_SECONDS;
      const t = progress * progress * (3 - 2 * progress);
      controls.target.lerpVectors(motion.startTarget, motion.endTarget, t);
      spherical.set(
        THREE.MathUtils.lerp(motion.start.radius, motion.end.radius, t),
        THREE.MathUtils.lerp(motion.start.phi, motion.end.phi, t),
        THREE.MathUtils.lerp(motion.start.theta, motion.end.theta, t)
      );
      camera.position
        .copy(controls.target)
        .add(offset.setFromSpherical(spherical));
      controls.update();
      if (progress === 1) transition.current = null;
    }
    controls.maxDistance = Math.max(
      maxDistance,
      camera.position.distanceTo(controls.target),
      motion?.end.radius ?? 0
    );
    if (enabled && clampOrbitTargetAboveGround(camera, controls))
      controls.update();

    const courseDepth = camera.position.distanceTo(range.center) + range.radius;
    updateOrbitClipping(camera, scene.fog, courseDepth);
    // While disabled (fly-through, item drags) the camera is not the orbit's.
    if (enabled) saveOrbitFrame(savedFrame, camera.position, controls.target);
  });

  return (
    <>
      <WheelBridge
        controlsRef={orbitControlsRef}
        enabled={active && enabled && !isTouchDevice}
        minDistance={MIN_DISTANCE}
        targetDistanceRef={wheelDistance}
      />
      <OrbitControls
        ref={orbitControlsRef}
        makeDefault
        enabled={enabled && active}
        enableDamping
        dampingFactor={0.08}
        enableZoom={isTouchDevice}
        screenSpacePanning
        maxPolarAngle={ORBIT_MAX_POLAR_ANGLE}
        minDistance={MIN_DISTANCE}
        mouseButtons={{
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: isTouchDevice ? THREE.MOUSE.DOLLY : THREE.MOUSE.PAN,
          RIGHT: THREE.MOUSE.PAN,
        }}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
    </>
  );
}
