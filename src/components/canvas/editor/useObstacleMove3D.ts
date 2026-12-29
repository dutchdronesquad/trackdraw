import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import { useHistorySession } from "@/hooks/account/useHistorySession";
import { createShapeDragResolver } from "@/lib/canvas/shape-drag";
import type { Shape } from "@/lib/types";
import {
  useSessionActions,
  useTrackActions,
  useUiActions,
} from "@/store/actions";
import { useEditor } from "@/store/editor";
import { useHandleReading } from "@/store/handle-reading";
import { useObstacleMove, type ObstacleMove } from "@/store/obstacle-move";

export const MOVE_PLANE_Y = 0.075;
const DRAG_THRESHOLD = { mouse: 3, touch: 6 };
const MODIFIERS = new Set(["Alt", "Shift", "Meta", "Control"]);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -MOVE_PLANE_Y);
const hit = new THREE.Vector3();

/** Field position under the pointer, or null when it says nothing useful. */
export function groundPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  camera: THREE.Camera
) {
  if (!rect.width || !rect.height) return null;
  ndc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    1 - ((clientY - rect.top) / rect.height) * 2
  );
  raycaster.setFromCamera(ndc, camera);
  const { origin, direction } = raycaster.ray;
  // Near the horizon one pixel spans many metres.
  const towardsPlane =
    direction.y * Math.sign(MOVE_PLANE_Y - origin.y || Number.NaN);
  if (!(towardsPlane > 0.02)) return null;
  const point = raycaster.ray.intersectPlane(plane, hit);
  return point && Number.isFinite(point.x + point.z)
    ? { x: point.x, y: point.z }
    : null;
}

/** Drag session of the move grip. Only a valid release changes the design. */
export function useObstacleMove3D(shapeId: string, isMobile: boolean) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const { startSession, finishSession, cancelSession } =
    useHistorySession(useSessionActions());
  const { updateShape } = useTrackActions();
  const { setLiveShapePatch, clearLiveShapePatch } = useUiActions();
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cancelRef.current?.(), [shapeId]);

  return useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      const native = event.nativeEvent;
      const element = gl.domElement;
      const { track, ui } = useEditor.getState();
      const shape = track.design.shapeById[shapeId];
      if (
        native.button !== 0 ||
        !native.isPrimary ||
        !shape ||
        shape.locked ||
        useObstacleMove.getState().move ||
        useHandleReading.getState()
      )
        return;
      const groundAt = (e: PointerEvent) =>
        groundPoint(
          e.clientX,
          e.clientY,
          element.getBoundingClientRect(),
          camera
        );
      const grab = groundAt(native);
      if (!grab || !startSession()) return;
      event.stopPropagation();
      // The orbit controls listen on the same element and must miss this press.
      native.stopImmediatePropagation();

      const { pointerId } = native;
      const touch = isMobile || native.pointerType === "touch";
      const threshold = touch ? DRAG_THRESHOLD.touch : DRAG_THRESHOLD.mouse;
      const start = { x: shape.x, y: shape.y };
      const resolve = createShapeDragResolver({
        field: track.design.field,
        shapes: track.design.shapeOrder.map((id) => track.design.shapeById[id]),
        shapeId,
        snap:
          ui.snapEnabled &&
          !(native.altKey || native.shiftKey || native.metaKey),
      });
      const local = (e: PointerEvent) => {
        const rect = element.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
      };
      const down = new Set([pointerId]);
      let finished = false;
      let move: ObstacleMove = {
        id: shapeId,
        dragging: false,
        start,
        position: start,
        snap: null,
        touch,
        pointer: local(native),
      };
      useObstacleMove.setState({ move, outcome: null });
      try {
        element.setPointerCapture(pointerId);
      } catch {
        // The pointer can already be gone. Window listeners still end the drag.
      }

      const apply = (e: PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        if (
          !move.dragging &&
          Math.hypot(e.clientX - native.clientX, e.clientY - native.clientY) <
            threshold
        )
          return;
        const ground = groundAt(e);
        move = { ...move, dragging: true, pointer: local(e) };
        if (ground) {
          const { snap, ...position } = resolve({
            x: start.x + ground.x - grab.x,
            y: start.y + ground.y - grab.y,
          });
          const moved =
            position.x !== move.position.x || position.y !== move.position.y;
          move = { ...move, position, snap };
          // The 2D view shows a moved item only when the patch names its kind.
          if (moved)
            setLiveShapePatch(shapeId, {
              kind: shape.kind,
              ...position,
            } as Partial<Shape>);
        }
        useObstacleMove.setState({ move });
      };

      const stop = () => {
        if (finished) return false;
        finished = true;
        cancelRef.current = null;
        listeners.abort();
        unsubscribe();
        try {
          element.releasePointerCapture(pointerId);
        } catch {
          // Already released.
        }
        return true;
      };

      const release = (e: PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        apply(e);
        if (!stop()) return;
        const { position } = move;
        const changed = position.x !== start.x || position.y !== start.y;
        finishSession(() => {
          if (changed) updateShape(shapeId, position);
        });
        clearLiveShapePatch(shapeId);
        useObstacleMove.setState({
          move: null,
          outcome: changed
            ? { kind: "moved", start, position, at: performance.now() }
            : null,
        });
      };

      const cancel = () => {
        if (!stop()) return;
        clearLiveShapePatch(shapeId);
        cancelSession();
        const hold = down.size > 1;
        useObstacleMove.setState({
          move: null,
          hold,
          outcome: move.dragging
            ? { kind: "cancelled", at: performance.now() }
            : null,
        });
        if (hold) holdCamera(down);
      };
      cancelRef.current = cancel;

      const listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      window.addEventListener("pointermove", apply, options);
      window.addEventListener("pointerup", release, options);
      const lost = (e: PointerEvent) => {
        if (e.pointerId === pointerId) cancel();
      };
      window.addEventListener("pointercancel", lost, options);
      element.addEventListener("lostpointercapture", lost, options);
      window.addEventListener(
        "pointerdown",
        (e) => {
          if (e.pointerId === pointerId) return;
          down.add(e.pointerId);
          cancel();
        },
        options
      );
      window.addEventListener(
        "keydown",
        (e) => {
          if (MODIFIERS.has(e.key)) return;
          // Other shortcuts run after the cancel, so they reach the history.
          cancel();
          if (e.key !== "Escape") return;
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        options
      );
      // Without capture, or a button losing focus would end the drag.
      window.addEventListener("blur", cancel, { signal: listeners.signal });
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.visibilityState === "hidden") cancel();
        },
        options
      );
      const unsubscribe = useEditor.subscribe(({ session, track, ui }) => {
        const current = track.design.shapeById[shapeId];
        if (
          !current ||
          current.locked ||
          current.x !== start.x ||
          current.y !== start.y ||
          ui.activeTool !== "select" ||
          session.selection.length !== 1 ||
          session.selection[0] !== shapeId
        )
          cancel();
      });
    },
    [
      camera,
      cancelSession,
      clearLiveShapePatch,
      finishSession,
      gl,
      isMobile,
      setLiveShapePatch,
      shapeId,
      startSession,
      updateShape,
    ]
  );
}

/** A finger left over from a cancelled drag must not swing the camera. */
function holdCamera(down: Set<number>) {
  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  const free = () => {
    listeners.abort();
    useObstacleMove.setState({ hold: false });
  };
  const lift = (event: PointerEvent) => {
    down.delete(event.pointerId);
    if (!down.size) free();
  };
  window.addEventListener("pointerup", lift, options);
  window.addEventListener("pointercancel", lift, options);
  window.addEventListener(
    "pointerdown",
    (event) => down.add(event.pointerId),
    options
  );
  window.addEventListener("blur", free, { signal: listeners.signal });
}
