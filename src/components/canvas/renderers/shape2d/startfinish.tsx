import { Group, Rect, Text, Line, Circle } from "react-konva";
import {
  getStartFinish2DShape,
  START_PAD_TEXT_COLOR,
} from "@/lib/track/shape2d";
import { getShapeTimingMarker, getTimingMarkerColor } from "@/lib/track/timing";
import { m2px } from "@/lib/track/units";
import type { StartFinishShape } from "@/lib/types";

export function renderStartFinish(
  shape: StartFinishShape,
  selected: boolean,
  ppm: number
) {
  const marker = getShapeTimingMarker(shape);
  const base = getStartFinish2DShape(shape, ppm);
  const color = marker ? getTimingMarkerColor(marker) : base.color;
  const { padDepth, padWidth, pads, totalWidth } = base;
  return (
    <>
      {selected && (
        <Rect
          width={totalWidth + m2px(0.3, ppm)}
          height={padDepth + m2px(0.3, ppm)}
          offsetX={(totalWidth + m2px(0.3, ppm)) / 2}
          offsetY={(padDepth + m2px(0.3, ppm)) / 2}
          stroke="#60a5fa"
          strokeWidth={1}
          opacity={0.85}
          cornerRadius={2}
          listening={false}
        />
      )}
      {pads.map(({ index, x }) => {
        return (
          <Group key={index} x={x}>
            <Rect
              width={padWidth}
              height={padDepth}
              offsetX={padWidth / 2}
              offsetY={padDepth / 2}
              fill="#263448"
              stroke={color}
              strokeWidth={padWidth * 0.075}
              cornerRadius={padWidth * 0.1}
            />
            <Circle
              radius={padWidth * 0.335}
              stroke="#d7e5ef"
              strokeWidth={padWidth * 0.03}
              listening={false}
            />
            <Line
              points={[
                -padWidth * 0.24,
                -padDepth * 0.36,
                0,
                -padDepth * 0.44,
                padWidth * 0.24,
                -padDepth * 0.36,
              ]}
              stroke={color}
              strokeWidth={padWidth * 0.065}
              listening={false}
            />
            <Text
              text={String(index + 1)}
              fontSize={Math.max(7, padWidth * 0.45)}
              fontStyle="bold"
              fill={START_PAD_TEXT_COLOR}
              align="center"
              width={padWidth}
              offsetX={padWidth / 2}
              offsetY={Math.max(7, padWidth * 0.45) / 2}
              listening={false}
            />
          </Group>
        );
      })}
    </>
  );
}
