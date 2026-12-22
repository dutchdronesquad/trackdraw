import { Line, Rect } from "react-konva";
import {
  getFrameSymbol,
  SYMBOL_TRIM_COLOR,
  type FrameSymbolOptions,
} from "@/lib/track/shape2d";

/** Top view of a TrackDraw gate, ladder or tower. */
export function FrameSymbol(props: FrameSymbolOptions & { color: string }) {
  const { color, depth, width } = props;
  const symbol = getFrameSymbol(props);
  return (
    <>
      <Rect
        x={symbol.x}
        y={symbol.y}
        width={width}
        height={depth}
        fill={color}
        opacity={symbol.barOpacity}
        cornerRadius={symbol.radius}
      />
      {symbol.posts.map((x) => (
        <Rect
          key={x}
          x={x}
          y={symbol.y}
          width={symbol.postWidth}
          height={depth}
          fill={color}
          cornerRadius={symbol.radius}
          listening={false}
        />
      ))}
      {symbol.openings.map(([start, end]) => (
        <Line
          key={start}
          points={[start, 0, end, 0]}
          stroke={SYMBOL_TRIM_COLOR}
          strokeWidth={symbol.trimWidth}
          lineCap="round"
          listening={false}
        />
      ))}
    </>
  );
}
