import { Line, Rect } from "react-konva";
import { getTunnel2DShape } from "@/lib/track/shape2d";
import { m2px } from "@/lib/track/units";
import type { TunnelShape } from "@/lib/types";

/**
 * Two walls along the travel axis, dashed open ends and chevrons pointing to
 * the exit. Local +Y is the travel direction inside the rotated item group.
 */
export function renderTunnel(
  shape: TunnelShape,
  selected: boolean,
  ppm: number
) {
  const { color, length, openingWidth, wall, width } = getTunnel2DShape(
    shape,
    ppm
  );
  const selectionPad = m2px(0.3, ppm);
  const halfLength = length / 2;
  const wallX = openingWidth / 2 + wall / 2;
  const chevron = Math.min(openingWidth * 0.28, length * 0.18);
  const chevronStroke = Math.max(1.5, Math.min(3, chevron * 0.22));
  const chevronGap = chevron * 0.9;

  return (
    <>
      {selected && (
        <Rect
          width={width + selectionPad}
          height={length + selectionPad}
          offsetX={(width + selectionPad) / 2}
          offsetY={(length + selectionPad) / 2}
          stroke="#60a5fa"
          strokeWidth={1}
          opacity={0.85}
          cornerRadius={2}
          listening={false}
        />
      )}
      <Rect
        width={openingWidth}
        height={length}
        offsetX={openingWidth / 2}
        offsetY={halfLength}
        fill={color}
        opacity={0.16}
        strokeEnabled={false}
      />
      {[-wallX, wallX].map((x) => (
        <Rect
          key={`wall-${x}`}
          x={x}
          width={wall}
          height={length}
          offsetX={wall / 2}
          offsetY={halfLength}
          fill={color}
          strokeEnabled={false}
          listening={false}
        />
      ))}
      {[-halfLength, halfLength].map((y) => (
        <Line
          key={`opening-${y}`}
          points={[-openingWidth / 2, y, openingWidth / 2, y]}
          stroke={color}
          strokeWidth={1.2}
          dash={[4, 4]}
          opacity={0.7}
          listening={false}
        />
      ))}
      {[-chevronGap / 2, chevronGap / 2].map((offset) => (
        <Line
          key={`chevron-${offset}`}
          points={[
            -chevron * 0.75,
            offset - chevron / 2,
            0,
            offset + chevron / 2,
            chevron * 0.75,
            offset - chevron / 2,
          ]}
          stroke={color}
          strokeWidth={chevronStroke}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      ))}
    </>
  );
}
