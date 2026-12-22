import type { Shape, TrackDesign } from "@/lib/types";

// Metres, centred on the court. The lap and floor dimensions are published by
// Sportpaleis. The radius, banking profile and building envelope are estimates.
export const alkmaarField = { width: 46, height: 42 };
export const alkmaarDimensions = { ...alkmaarField, ceilingHeight: 11 };
// The outer rail fits inside 112 × 66 m at the published court size.
export const alkmaarViewSize = { width: 112, height: 66 };
export const pillarOffset = 24;
const corners = [
  [24, -20.8],
  [38, -10.5],
  [38, 10.5],
  [24, 20.8],
  [-24, 20.8],
  [-38, 10.5],
  [-38, -10.5],
  [-24, -20.8],
];

export const alkmaarNets = {
  height: 7.44,
  panels: [
    ...corners.map((corner, i) => [corner, corners[(i + 1) % corners.length]]),
    // Close the two ends of the court at the columns, inside the outer run.
    ...[-pillarOffset, pillarOffset].map((x) => [
      [x, -20.8],
      [x, 20.8],
    ]),
  ],
};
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
    location: { id: "alkmaar" },
    field: { ...blank.field, ...alkmaarDimensions },
    shapeOrder: [lap.id],
    shapeById: { [lap.id]: lap },
  };
}
