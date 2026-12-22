import { MathUtils, Vector3, type Camera } from "three";
import { ROTATION_SNAP_STEP_DEG } from "../preview3d/math";

const rad = Math.PI / 180;
const ink = "#0f172a";
const light = "#f8fafc";
const amber = "#ffb020";

export function rotationDelta(start: number, end: number) {
  return Math.round(MathUtils.euclideanModulo(end - start + 180, 360) - 180);
}

export function ringRadius(
  world: number,
  pixelsPerUnit: number,
  width: number
) {
  // Leave room for the pointer, chevrons and its touch target in narrow panes.
  const limit = MathUtils.clamp(width / 2 - 48, 74, 250);
  return MathUtils.clamp(world * pixelsPerUnit, 74, limit) / pixelsPerUnit;
}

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
    return (
      Math.max(Math.abs(px - this.grip.x), Math.abs(py - this.grip.y)) <=
      (touch ? 26 : 20)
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

export function drawRotationDial(
  ctx: CanvasRenderingContext2D,
  p: RingProjection,
  {
    heading,
    delta,
    dragging,
    fine,
    touch,
    hideLabel,
    dark,
    detail,
    band,
    chevrons,
  }: {
    heading: number;
    delta: number;
    dragging: boolean;
    fine: boolean;
    touch: boolean;
    hideLabel: boolean;
    dark: boolean;
    detail: number;
    band: number;
    chevrons: number;
  }
) {
  const { grip, center } = p;
  const tangent = p.project(heading + 0.1);
  const angle = Math.atan2(tangent.y - grip.y, tangent.x - grip.x);
  const nx = Math.sin(angle),
    ny = -Math.cos(angle);
  const size = touch ? 1.26 : 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const stroke = (color: string, width: number) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width + 2;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  if (band > 0 && delta) {
    ctx.globalAlpha = band;
    const start = heading - delta;
    ctx.beginPath();
    for (let i = 0; i <= Math.abs(delta); i++) {
      const v = p.project(start + i * Math.sign(delta));
      ctx.lineTo(v.x, v.y);
    }
    stroke(amber, 5);
    const v = p.project(start);
    ctx.beginPath();
    ctx.arc(v.x, v.y, 4, 0, Math.PI * 2);
    stroke(amber, 2);
    ctx.fillStyle = light;
    ctx.fill();
  }
  function tick(a: number, length: number, alpha: number, major: boolean) {
    const v = p.project(a);
    const dx = center.x - v.x,
      dy = center.y - v.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const x = dx / len,
      y = dy / len;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y);
    ctx.lineTo(v.x + x * length, v.y + y * length);
    stroke(light, major ? 2 : 1.2);
    if (major && band > 0 && len > 42) {
      ctx.globalAlpha = band;
      ctx.font = "600 12px sans-serif";
      ctx.lineWidth = 3;
      ctx.strokeStyle = ink;
      ctx.fillStyle = light;
      const label = a + "°";
      ctx.strokeText(label, v.x + x * 27, v.y + y * 27);
      ctx.fillText(label, v.x + x * 27, v.y + y * 27);
    }
  }
  if (detail > 0) {
    for (let a = 0; a < 360; a += ROTATION_SNAP_STEP_DEG) {
      const diff = Math.abs(rotationDelta(heading, a));
      const alpha = Math.max(
        band * (fine ? 0.32 : 1),
        (detail - band) * Math.max(0, 1 - diff / 75)
      );
      if (alpha > 0) tick(a, a % 90 === 0 ? 12 : 6, alpha, a % 90 === 0);
    }
    if (fine)
      for (let i = -12; i <= 12; i++)
        tick(
          heading + i,
          i % 5 === 0 ? 8 : 4,
          detail * (1 - Math.abs(i) / 16),
          false
        );
  }
  ctx.save();
  ctx.translate(grip.x, grip.y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  if (chevrons > 0) {
    ctx.globalAlpha = chevrons;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sign * 21, -5);
      ctx.lineTo(sign * 26, 0);
      ctx.lineTo(sign * 21, 5);
      stroke(light, 1.8);
    }
  }
  ctx.globalAlpha = 1;
  const half = fine ? 9 : 15;
  ctx.beginPath();
  ctx.moveTo(-half, 6);
  ctx.quadraticCurveTo(0, 2, half, 6);
  ctx.quadraticCurveTo(half + 6, 3, half, -2);
  ctx.lineTo(9, -3);
  ctx.lineTo(0, -20);
  ctx.lineTo(-9, -3);
  ctx.lineTo(-half, -2);
  ctx.quadraticCurveTo(-half - 6, 3, -half, 6);
  ctx.closePath();
  stroke(light, 2.4);
  ctx.fillStyle = dragging ? amber : "#2699ff";
  ctx.fill();
  ctx.restore();
  if (hideLabel || !detail) return;
  ctx.globalAlpha = detail;
  const value = heading + "°",
    change = dragging ? (delta >= 0 ? " +" : " ") + delta + "°" : "";
  ctx.font = "600 14px sans-serif";
  const width = ctx.measureText(value + change).width + 22;
  const offset = 39 + (Math.abs(nx) * width) / 2;
  const x = grip.x + nx * offset,
    y = grip.y + ny * offset;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 14, width, 28, 14);
  ctx.fillStyle = dark ? ink : light;
  ctx.fill();
  ctx.strokeStyle = dark ? "#475569" : "#94a3b8";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = dark ? light : ink;
  ctx.fillText(value, x - width / 2 + 11, y);
  ctx.fillStyle = dark ? amber : "#a84c00";
  ctx.fillText(change, x - width / 2 + 11 + ctx.measureText(value).width, y);
}
