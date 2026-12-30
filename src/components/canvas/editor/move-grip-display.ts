import { metersToFeet, type MeasurementUnitSystem } from "@/lib/track/units";

type Point = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;

const ink = "#0f172a";
const light = "#f8fafc";
const amber = "#ffb020";
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

export function formatMoveValue(
  meters: number,
  unitSystem: MeasurementUnitSystem,
  signed: boolean
) {
  const imperial = unitSystem === "imperial";
  const value = imperial ? metersToFeet(meters) : meters;
  const size = Math.round(Math.abs(value) * 100) / 100;
  const sign = !size ? "" : value < 0 ? "\u2212" : signed ? "+" : "";
  return `${sign}${size} ${imperial ? "ft" : "m"}`;
}

function outlined(ctx: Ctx, color: string, width: number) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width + 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function trace(ctx: Ctx, points: Point[]) {
  ctx.beginPath();
  for (const { x, y } of points) ctx.lineTo(x, y);
}

function bracketPath(ctx: Ctx, { x, y }: Point, size: number, arm: number) {
  ctx.beginPath();
  for (const [a, b] of corners) {
    ctx.moveTo(x + a * size, y + b * (size - arm));
    ctx.lineTo(x + a * size, y + b * size);
    ctx.lineTo(x + a * (size - arm), y + b * size);
  }
}

export function drawMoveGrip(
  ctx: Ctx,
  { x, y }: Point,
  state: { touch: boolean; hover: boolean; active: boolean }
) {
  const { touch, hover, active } = state;
  const radius = (touch ? 17 : 15) * (hover ? 1.12 : 1);
  const disc = (r: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  if (active) disc(touch ? 27 : 23, "rgba(255,176,32,.28)");
  disc(radius + 1.6, ink);
  disc(radius, active ? amber : light);

  const length = radius * 0.66;
  const head = length * 0.38;
  ctx.beginPath();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const tip = { x: x + dx * length, y: y + dy * length };
    ctx.moveTo(x, y);
    ctx.lineTo(tip.x, tip.y);
    for (const side of [-1, 1]) {
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(
        tip.x - dx * head + dy * side * head,
        tip.y - dy * head + dx * side * head
      );
    }
  }
  ctx.strokeStyle = hover && !active ? "#0b6bbd" : ink;
  ctx.lineWidth = touch ? 2.1 : 1.9;
  ctx.stroke();
}

/** Ties a grip beside the ring to the point it moves. */
export function drawLeader(ctx: Ctx, from: Point, to: Point, active: boolean) {
  const color = active ? amber : light;
  trace(ctx, [from, to]);
  outlined(ctx, color, 1.6);
  ctx.beginPath();
  ctx.arc(to.x, to.y, 2.5, 0, Math.PI * 2);
  outlined(ctx, color, 2);
}

/** The mark of a snapped position, also used in the readout. */
export function drawSnapBrackets(ctx: Ctx, center: Point, touch: boolean) {
  bracketPath(ctx, center, touch ? 25 : 22, 8);
  outlined(ctx, light, 2);
}

/** Field axis through the item, named at the end that is in view. */
export function drawAxis(
  ctx: Ctx,
  ends: [Point, Point],
  name: string,
  label: Point,
  snapped: boolean
) {
  trace(ctx, ends);
  ctx.globalAlpha = snapped ? 0.85 : 0.7;
  ctx.setLineDash(snapped ? [] : [5, 6]);
  outlined(ctx, light, 1.2);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.font = "600 12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;
  ctx.strokeText(name, label.x, label.y);
  ctx.fillStyle = light;
  ctx.fillText(name, label.x, label.y);
}

/** From the open start dot, along X and then along Y. */
export function drawMovePath(ctx: Ctx, points: Point[], alpha: number) {
  ctx.globalAlpha = alpha;
  trace(ctx, points);
  outlined(ctx, amber, 3);
  ctx.beginPath();
  ctx.arc(points[0].x, points[0].y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = light;
  ctx.fill();
  outlined(ctx, amber, 1.8);
  ctx.globalAlpha = 1;
}

type ReadoutPart = {
  text: string;
  tone?: "accent" | "muted";
  icon?: "snap" | "free";
};

export function drawReadout(
  ctx: Ctx,
  parts: ReadoutPart[],
  center: Point,
  width: number,
  dark: boolean,
  alpha: number
) {
  const gap = 10;
  const iconWidth = 18;
  ctx.globalAlpha = alpha;
  ctx.font = "600 14px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const widths = parts.map(
    ({ text, icon }) => ctx.measureText(text).width + (icon ? iconWidth : 0)
  );
  const total =
    widths.reduce((sum, value) => sum + value, 0) +
    gap * (parts.length - 1) +
    24;
  const x = Math.max(total / 2 + 8, Math.min(width - total / 2 - 8, center.x));
  const y = center.y;
  ctx.beginPath();
  ctx.roundRect(x - total / 2, y - 14, total, 28, 14);
  ctx.fillStyle = dark ? ink : light;
  ctx.fill();
  ctx.strokeStyle = dark ? "#475569" : "#94a3b8";
  ctx.lineWidth = 1;
  ctx.stroke();

  let left = x - total / 2 + 12;
  parts.forEach(({ text, tone, icon }, i) => {
    ctx.fillStyle = ctx.strokeStyle =
      tone === "accent"
        ? dark
          ? amber
          : "#a84c00"
        : tone === "muted"
          ? dark
            ? "#cbd5e1"
            : "#475569"
          : dark
            ? light
            : ink;
    ctx.lineWidth = 1.6;
    if (icon === "snap") {
      bracketPath(ctx, { x: left + 6, y }, 5.5, 3.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(left + 6, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (icon === "free") {
      ctx.setLineDash([2.4, 2.6]);
      ctx.beginPath();
      ctx.arc(left + 6, y, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillText(text, left + (icon ? iconWidth : 0), y + 0.5);
    left += widths[i] + gap;
  });
  ctx.globalAlpha = 1;
}
