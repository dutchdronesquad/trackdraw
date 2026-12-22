import type { Shape, TrackDesign } from "@/lib/types";

// Metres, centred on the court. The lap and floor dimensions are published by
// Sportpaleis. The radius, banking profile and building envelope are estimates.
export const alkmaarField = { width: 46, height: 42 };
// The outer rail fits inside 112 × 66 m at the published court size.
// Only expand the view, never the editable field. Also works in canvas pixels.
export function alkmaarViewSize(width: number, height: number) {
  return {
    width: (width * 112) / alkmaarField.width,
    height: (height * 66) / alkmaarField.height,
  };
}
export const pillarOffset = 24;
export const straightAngle = (16 * Math.PI) / 180;
export const trackWidth = 8;
export const concourseHeight = trackWidth * Math.sin(straightAngle);
const radius = 25;
const straight = 125 - Math.PI * radius;

// Distance along the 250 m measuring line, clockwise from the middle of a straight.
// The bank is flat across each section, easing into the bends before the tangent.
export function bankPoint(distance: number, across: number) {
  const s = ((distance % 250) + 250) % 250;
  const side = s < 125 ? 1 : -1;
  const t = (s % 125) - 62.5;
  const angle = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, t / radius));
  const transition = Math.max(0, Math.min(1, (Math.abs(t) - 17) / 34));
  const slope =
    straightAngle +
    ((42 * Math.PI) / 180 - straightAngle) *
      (1 - transition * transition * (3 - 2 * transition));
  const r = radius + (across - 0.2) * Math.cos(slope);
  return {
    x:
      side *
      (straight / 2 +
        Math.cos(angle) * r -
        Math.max(0, Math.abs(t) - (Math.PI * radius) / 2)),
    y: side * Math.sin(angle) * r,
    z: (across + 0.77) * Math.sin(slope),
  };
}

export function alkmaarStarter(blank: TrackDesign): TrackDesign {
  const lap: Shape = {
    id: "alkmaar-lap",
    kind: "polyline",
    closed: true,
    x: 0,
    y: 0,
    rotation: 0,
    strokeWidth: 0.18,
    color: "#2188ff",
    points: Array.from({ length: 40 }, (_, i) => {
      const p = bankPoint(i * 6.25, 3.5);
      return {
        x: p.x + alkmaarField.width / 2,
        y: p.y + alkmaarField.height / 2,
        z: p.z + 1.9,
      };
    }),
  };
  return {
    ...blank,
    field: { ...blank.field, ...alkmaarField },
    shapeOrder: [lap.id],
    shapeById: { [lap.id]: lap },
  };
}
