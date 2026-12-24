import { Line, Rect } from "react-konva";
import {
  getBarrier2DShape,
  getBarrierMarks,
  SYMBOL_TRIM_COLOR,
} from "@/lib/track/shape2d";
import { m2px } from "@/lib/track/units";
import type { BarrierShape } from "@/lib/types";

export function renderBarrier(
  shape: BarrierShape,
  selected: boolean,
  ppm: number
) {
  const { color, depth, radius, width } = getBarrier2DShape(shape, ppm);
  const selectionPad = m2px(0.3, ppm);
  const marks = getBarrierMarks(shape.variant, width, depth);

  return (
    <>
      {selected && (
        <Rect
          width={width + selectionPad}
          height={depth + selectionPad}
          offsetX={(width + selectionPad) / 2}
          offsetY={(depth + selectionPad) / 2}
          stroke="#60a5fa"
          strokeWidth={1}
          opacity={0.85}
          cornerRadius={2}
          listening={false}
        />
      )}
      <Rect
        width={width}
        height={depth}
        offsetX={width / 2}
        offsetY={depth / 2}
        fill={color}
        cornerRadius={radius}
      />
      {marks.lines.map((points) => (
        <Line
          key={points.join()}
          points={points}
          stroke={SYMBOL_TRIM_COLOR}
          strokeWidth={marks.strokeWidth}
          lineJoin="round"
          listening={false}
        />
      ))}
    </>
  );
}
