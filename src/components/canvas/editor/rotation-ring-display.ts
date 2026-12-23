import { normalizeRotationDegrees } from "@/lib/track/orientation";
import { ROTATION_SNAP_STEP_DEG } from "@/lib/canvas/rotation";

const rad = Math.PI / 180;
const ink = "#0f172a";
const light = "#f8fafc";
const amber = "#ffb020";

export function rotationDelta(start: number, end: number) {
  return Math.round(normalizeRotationDegrees(end - start + 180) - 180);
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
  const speed = Math.hypot(tangent.x - grip.x, tangent.y - grip.y) / 0.1;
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
  // Follow the projected ring, including its curvature at overview zoom.
  const span = Math.min(34, ((fine ? 10 : 17) * size) / Math.max(speed, 0.01));
  const color = dragging ? amber : "#1689ea";
  ctx.globalAlpha = 1;
  function strokeGripArc(inkColor: string, width: number) {
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      const v = p.project(heading + (span * i) / 8);
      ctx.lineTo(v.x, v.y);
    }
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = width * size;
    ctx.stroke();
  }
  strokeGripArc(light, 7);

  // In perspective the radial direction can differ from the screen normal.
  const dx = grip.x - center.x,
    dy = grip.y - center.y;
  const radius = Math.max(1, Math.hypot(dx, dy));
  const tip = Math.min(16 * size, Math.max(8, radius * 0.42));
  const left = p.project(heading - span / 2);
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(grip.x + (dx / radius) * tip, grip.y + (dy / radius) * tip);
  const right = p.project(heading + span / 2);
  ctx.lineTo(right.x, right.y);
  ctx.strokeStyle = light;
  ctx.lineWidth = 2 * size;
  ctx.stroke();
  ctx.lineTo(grip.x, grip.y);
  ctx.fillStyle = color;
  ctx.fill();
  strokeGripArc(color, 5);

  if (chevrons > 0) {
    ctx.globalAlpha = chevrons;
    for (const sign of [-1, 1]) {
      const a = heading + sign * span * 1.52;
      const v = p.project(a);
      const x = v.x,
        y = v.y;
      const prev = p.project(a - sign * 0.1);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(y - prev.y, x - prev.x));
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(-3, -4);
      ctx.lineTo(1, 0);
      ctx.lineTo(-3, 4);
      stroke(light, 1.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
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
