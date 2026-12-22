import { Line, Rect } from "react-konva";
import { getFrameSymbol, type FrameSymbolOptions } from "@/lib/track/shape2d";

/** Top view of a TrackDraw gate, ladder or tower. */
export function FrameSymbol(props: FrameSymbolOptions & { color: string }) {
  const { color } = props;
  const { dash, lineWidth, lines, posts, postDepth, postRadius, postWidth, x } =
    getFrameSymbol(props);
  return (
    <>
      <Rect
        x={x}
        y={-postDepth / 2}
        width={props.width}
        height={postDepth}
        fill={color}
        opacity={0.16}
      />
      {lines.map((y) => (
        <Line
          key={y}
          points={[x, y, -x, y]}
          stroke={color}
          strokeWidth={lineWidth}
          dash={dash ?? undefined}
          listening={false}
        />
      ))}
      {posts.map((postX) => (
        <Rect
          key={postX}
          x={postX}
          y={-postDepth / 2}
          width={postWidth}
          height={postDepth}
          fill={color}
          cornerRadius={postRadius}
          listening={false}
        />
      ))}
    </>
  );
}
