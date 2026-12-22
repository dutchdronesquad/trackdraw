import { Rect } from "react-konva";
import { getLadder2DShape } from "@/lib/track/shape2d";
import { m2px } from "@/lib/track/units";
import type { LadderShape } from "@/lib/types";
import { FrameSymbol } from "./frame-symbol";

export function renderLadder(
  shape: LadderShape,
  selected: boolean,
  ppm: number
) {
  const ladder2d = getLadder2DShape(shape, ppm);
  const minimumDepth =
    shape.thick === undefined || ladder2d.variant === "panel-frame" ? 7 : 1;
  const barHeight = Math.max(ladder2d.depth, minimumDepth);
  const selectionPad = m2px(0.3, ppm);
  const { color, radius, width } = ladder2d;
  return (
    <>
      {selected && (
        <Rect
          width={width + selectionPad}
          height={barHeight + selectionPad}
          offsetX={(width + selectionPad) / 2}
          offsetY={(barHeight + selectionPad) / 2}
          stroke="#60a5fa"
          strokeWidth={1}
          opacity={0.85}
          cornerRadius={2}
          listening={false}
        />
      )}
      {ladder2d.variant === "frame-only" ? (
        <FrameSymbol
          width={width}
          depth={barHeight}
          panelWidth={ladder2d.panelWidth}
          levels={Math.max(1, shape.rungs ?? 3)}
          raised={(shape.elevation ?? 0) > 0}
          color={color}
        />
      ) : (
        <Rect
          width={width}
          height={barHeight}
          offsetX={width / 2}
          offsetY={barHeight / 2}
          fill={color}
          opacity={0.88}
          cornerRadius={radius}
          strokeEnabled={false}
        />
      )}
    </>
  );
}
