import { Ellipse, Rect } from "react-konva";
import type { PlantShape } from "@/lib/types";
import { plantDefaults } from "@/lib/track/plants";
import { getPlant2DShape } from "@/lib/track/shape2d";

export function renderPlant(shape: PlantShape, selected: boolean, ppm: number) {
  const { width, height, x, y } = getPlant2DShape(shape, ppm);
  const style = {
    fill: shape.color ?? plantDefaults[shape.kind].color,
    opacity: 0.83,
    stroke: selected ? "#2563eb" : "#225338",
    strokeWidth: selected ? 2 : 1,
  };
  if (shape.kind === "tree")
    return (
      <>
        <Ellipse radiusX={width / 2} radiusY={height / 2} {...style} />
        <Ellipse
          x={-width * 0.08}
          y={-height * 0.08}
          radiusX={width * 0.32}
          radiusY={height * 0.32}
          fill="#ffffff"
          opacity={0.17}
          listening={false}
        />
        <Ellipse
          radiusX={width * 0.055}
          radiusY={height * 0.055}
          fill="#67462f"
          listening={false}
        />
      </>
    );
  return (
    <>
      <Rect
        x={x}
        y={y}
        width={width}
        height={height}
        cornerRadius={Math.min(width, height) * 0.13}
        {...style}
      />
      <Rect
        x={x * 0.9}
        y={y * 0.65}
        width={width * 0.9}
        height={height * 0.25}
        fill="#ffffff"
        opacity={0.23}
        listening={false}
      />
    </>
  );
}
