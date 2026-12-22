import { getShapeLocalBounds } from "../renderers/shape-bounds";
import type { Shape } from "@/lib/types";
import { normalizeRotationDegrees } from "@/lib/track/orientation";
import { ROTATION_SNAP_STEP_DEG } from "@/lib/canvas/rotation";

const rad = Math.PI / 180;
const ink = "#0f172a";
const light = "#f8fafc";
const amber = "#ffb020";

export function rotationDelta(start: number, end: number) {
  return Math.round(normalizeRotationDegrees(end - start + 180) - 180);
}

// Local bounds stay stable while rotating, including off-centre flags.
export function footprintRadius(shape: Shape, ppm: number) {
  const b = getShapeLocalBounds(shape, ppm);
  if (!b) return 0;
  return Math.hypot(
    Math.max(Math.abs(b.x), Math.abs(b.x + b.width)),
    Math.max(Math.abs(b.y), Math.abs(b.y + b.height))
  );
}

export function ringRadiusPx(footprintPx: number, touch: boolean) {
  // Leave the centre available for moving even at overview zoom.
  return touch
    ? Math.max(44, footprintPx + 26)
    : Math.max(32, footprintPx + 18);
}

type CanvasFrame = { width: number; height: number; inset?: number };
type Point = { x: number; y: number };
type DialProjection = {
  center: Point;
  grip: Point;
  project: (angle: number) => Point;
};

export function flatDial(
  center: Point,
  radius: number,
  offset: number,
  heading: number
) {
  const project = (a: number) => ({
    x: center.x + Math.cos((a + offset) * rad) * radius,
    y: center.y + Math.sin((a + offset) * rad) * radius,
  });
  return { center, grip: project(heading), project };
}

export function valuePosition(
  grip: Point,
  nx: number,
  ny: number,
  width: number,
  frame?: CanvasFrame
) {
  const half = width / 2;
  const distance = 39 + Math.abs(nx) * half;
  const x = grip.x + nx * distance,
    y = grip.y + ny * distance;
  if (!frame) return { x, y };
  const inset = frame.inset ?? 0;
  const clampX = (v: number) =>
    Math.max(inset + half + 4, Math.min(frame.width - half - 4, v));
  const clampY = (v: number) =>
    Math.max(inset + 18, Math.min(frame.height - 18, v));
  const u = clampX(x),
    v = clampY(y);
  if (Math.abs(u - grip.x) > half + 27 || Math.abs(v - grip.y) > 41)
    return { x: u, y: v };
  // Slide along the tangent toward the available space at a canvas edge.
  if (Math.abs(nx) > Math.abs(ny))
    return {
      x: u,
      y: clampY(grip.y + (grip.y < (frame.height + inset) / 2 ? 52 : -52)),
    };
  return {
    x: clampX(
      grip.x + (grip.x < (frame.width + inset) / 2 ? half + 36 : -half - 36)
    ),
    y: v,
  };
}

export function drawRotationDial(
  ctx: CanvasRenderingContext2D,
  p: DialProjection,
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
    flat,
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
    flat?: CanvasFrame;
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
    ctx.strokeStyle = flat && !dark ? light : ink;
    ctx.lineWidth = width + 2;
    ctx.stroke();
    ctx.strokeStyle = flat && !dark && color === light ? "#52647a" : color;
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
      ctx.strokeStyle = flat && !dark ? light : ink;
      ctx.fillStyle = flat && !dark ? ink : light;
      const inset = flat
        ? Math.abs(rotationDelta(heading, a)) < 13
          ? -33
          : -18
        : 27;
      const label = a + "°";
      ctx.strokeText(label, v.x + x * inset, v.y + y * inset);
      ctx.fillText(label, v.x + x * inset, v.y + y * inset);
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
  stroke("#fff", 2.4);
  ctx.fillStyle = dragging ? amber : "#2699ff";
  ctx.fill();
  ctx.restore();
  if (hideLabel || !detail) return;
  ctx.globalAlpha = detail;
  const value = heading + "°",
    change = dragging ? (delta >= 0 ? " +" : " ") + delta + "°" : "";
  ctx.font = "600 14px sans-serif";
  const width = ctx.measureText(value + change).width + 22;
  const { x, y } = valuePosition(grip, nx, ny, width, flat);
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
