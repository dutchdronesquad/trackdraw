import { Rect } from "react-konva";
import { getGym2DShape } from "@/lib/track/shape2d";
import type { GymShape } from "@/lib/types";
import { gymColor } from "@/lib/track/gym-equipment";

export function renderGymEquipment(
  shape: GymShape,
  selected: boolean,
  ppm: number
) {
  const bounds = getGym2DShape(shape, ppm);
  const { x, y, width, height } = bounds;
  const bench = shape.kind === "gymbench";
  const radius = Math.min(width, height) * (bench ? 0.12 : 0.18);
  return (
    <>
      {selected && (
        <Rect
          x={x - 4}
          y={y - 4}
          width={width + 8}
          height={height + 8}
          cornerRadius={radius + 3}
          stroke="#3b82f6"
          strokeWidth={1.5}
          dash={[5, 4]}
          listening={false}
        />
      )}
      <Rect
        {...bounds}
        fill={gymColor(shape)}
        stroke="#64381b"
        cornerRadius={radius}
        strokeWidth={1}
      />
      {bench ? (
        [-1, 1].map((side) => (
          <Rect
            key={side}
            x={side * width * 0.39 - width * 0.014}
            y={y}
            width={width * 0.028}
            height={height}
            fill="#744826"
            listening={false}
          />
        ))
      ) : (
        <Rect
          x={x + width * 0.055}
          y={y + height * 0.1}
          width={width * 0.89}
          height={height * 0.8}
          cornerRadius={radius * 0.65}
          stroke="#ffe0ab"
          strokeWidth={0.9}
          dash={[3, 2]}
          listening={false}
        />
      )}
    </>
  );
}
