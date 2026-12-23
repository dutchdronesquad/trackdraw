import { gripHitBox, RING_MARGIN_METRES } from "./rotation-ring-size";
import { getShapeLocalBounds } from "../renderers/shape-bounds";
import { getFlagProfile } from "@/lib/track/beachflag";
import type { OrientationShape } from "@/lib/track/orientation";
import { Vector3, type Camera } from "three";
const rad = Math.PI / 180;
// Same +Z origin and clockwise heading as the ground-plane drag session.
export class RingProjection {
  readonly center = new Vector3();
  readonly grip = new Vector3();
  private readonly scratch = new Vector3();
  private camera!: Camera;
  private width = 0;
  private height = 0;
  private x = 0;
  private z = 0;
  private offset = 0;
  radius = 0;
  update(
    camera: Camera,
    width: number,
    height: number,
    x: number,
    z: number,
    offset: number,
    radius: number,
    heading: number
  ) {
    this.camera = camera;
    this.width = width;
    this.height = height;
    this.x = x;
    this.z = z;
    this.offset = offset;
    this.radius = radius;
    this.center.copy(this.project(0, 0));
    this.grip.copy(this.project(heading));
  }
  hitsGrip(px: number, py: number, touch: boolean) {
    const { x, y, half } = gripHitBox(
      this.grip.x - this.center.x,
      this.grip.y - this.center.y,
      touch
    );
    return (
      Math.max(
        Math.abs(px - this.center.x - x),
        Math.abs(py - this.center.y - y)
      ) <= half
    );
  }

  // Consumers read the scratch point immediately. No per-tick Vector3 allocation.
  project(angle: number, r = this.radius) {
    const theta = (angle + this.offset) * rad;
    const v = this.scratch
      .set(this.x - Math.sin(theta) * r, 0.075, this.z + Math.cos(theta) * r)
      .project(this.camera);
    v.x = ((v.x + 1) * this.width) / 2;
    v.y = ((1 - v.y) * this.height) / 2;
    return v;
  }
}

export function groundRadius(shape: OrientationShape) {
  if (shape.kind === "flag")
    return getFlagProfile(shape.poleHeight ?? 3.5).width;
  // Sample at high resolution so minimum stroke widths do not inflate metres.
  const b = getShapeLocalBounds(shape, 100);
  if (!b) return 0;
  return (
    Math.hypot(
      Math.max(Math.abs(b.x), Math.abs(b.x + b.width)),
      Math.max(Math.abs(b.y), Math.abs(b.y + b.height))
    ) / 100
  );
}

export function groundRingRadius(shape: OrientationShape) {
  return groundRadius(shape) + RING_MARGIN_METRES;
}
