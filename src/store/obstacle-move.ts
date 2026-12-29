import { create } from "zustand";
import type { ShapeDragSnap } from "@/lib/canvas/shape-drag";

type Point = { x: number; y: number };

export type ObstacleMove = {
  id: string;
  dragging: boolean;
  start: Point;
  position: Point;
  snap: ShapeDragSnap | null;
  touch: boolean;
  /** Pointer position in the preview, in CSS pixels. */
  pointer: Point;
};

export type MoveGripBlocker = "edge" | "small" | "crowded" | "covered";

/** Transient state of the 3D move grip. Never part of the design. */
type ObstacleMoveState = {
  move: ObstacleMove | null;
  /** The camera waits until every finger has left the screen. */
  hold: boolean;
  hover: boolean;
  /** Why the grip has no room, or null while it can be used. */
  blocker: MoveGripBlocker | null;
  /** The selection marker sits behind the grip. */
  coversMarker: boolean;
  /** What the readout says briefly after a move. */
  outcome:
    | { kind: "moved"; start: Point; position: Point; at: number }
    | { kind: "cancelled"; at: number }
    | null;
};

export const useObstacleMove = create<ObstacleMoveState>(() => ({
  move: null,
  hold: false,
  hover: false,
  blocker: null,
  coversMarker: false,
  outcome: null,
}));
