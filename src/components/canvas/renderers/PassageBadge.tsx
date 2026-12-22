import { Rect, Text } from "react-konva";
import type { Badge } from "@/lib/track/passage-labels";

// Keep the equipment disc on the left. Each line is a separate visit.
export function PassageBadge({
  badge,
  x = 0,
  y = 0,
}: {
  badge: Badge;
  x?: number;
  y?: number;
}) {
  const height = badge.rows.length * 16 + 4;
  return (
    <>
      <Rect
        x={x + 5}
        y={y - 10}
        width={badge.width + 6}
        height={height}
        cornerRadius={6}
        fill="#111827"
      />
      <Text
        x={x + 11}
        y={y - 10}
        width={badge.width}
        height={height}
        align="center"
        verticalAlign="middle"
        text={badge.rows.join("\n")}
        lineHeight={16 / 11}
        fontSize={11}
        fontStyle="700"
        fill="#99f6e4"
      />
    </>
  );
}
