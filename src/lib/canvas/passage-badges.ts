import type { PolylinePoint } from "../types";

// Screen-space offset shared by the Konva hit target and mobile tap capture.
// Place repeated visits on opposite sides, even at identical coordinates.
export function passageBadges(points: PolylinePoint[], mobile: boolean) {
  const visits = new Map<string, number>();
  const badges = new Map<number, { dx: number; dy: number; number: number }>();
  points.forEach((point, index) => {
    const id = point.passage?.obstacleId;
    if (!id) return;
    const visit = visits.get(id) ?? 0;
    visits.set(id, visit + 1);
    const angle =
      (mobile ? Math.PI : (-3 * Math.PI) / 4) +
      (visit % 2) * Math.PI -
      ((Math.floor(visit / 2) % 2) * Math.PI) / 2;
    const radius = (mobile ? 32 : 25) + Math.floor(visit / 4) * 30;
    badges.set(index, {
      dx: Math.cos(angle) * radius,
      dy: Math.sin(angle) * radius,
      number: badges.size + 1,
    });
  });
  return badges;
}
