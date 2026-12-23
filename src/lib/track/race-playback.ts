import type { Shape } from "../types";
import type { Curve, Vector3 } from "three";

export type RacePass = {
  progress: number;
  distance: number;
  attacker: number;
  defender: number;
  lead: boolean;
};

// A read-only sampling contract for the director and drone renderer.
// The source owns timing, pass evidence and trajectories. Recorded sources
// keep the measured clock and never invoke the simulation planner.
export interface RacePlayback {
  readonly source: "simulation" | "recorded";
  readonly obscured?: (eye: Vector3, target: Vector3) => boolean;
  readonly takeoff?: ReturnType<typeof import("./race-start").planStart>;
  readonly shapes?: readonly Shape[];
  readonly length: number;
  readonly closed: boolean;
  readonly curve: Curve<Vector3>;
  readonly duration: number;
  point(distance: number): Vector3;
  racerPoint(distance: number, index: number): Vector3;
  pose(
    distance: number,
    index?: number
  ): { position: Vector3; forward: Vector3; up: Vector3 };
  distanceAt(seconds: number, index: number, count: number): number | null;
  passes(lap: number): readonly RacePass[];
}
