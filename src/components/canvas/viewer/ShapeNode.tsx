import { memo } from "react";
import { Group } from "react-konva";
import { m2px } from "@/lib/track/units";
import { getShapeCanvasRenderRotationOffset } from "@/lib/track/items/registry";
import type { Shape } from "@/lib/types";
import {
  renderLockedIndicator,
  renderShape2D,
} from "@/components/canvas/renderers/shape2d";
import { FrameGateSizeTag } from "@/components/canvas/renderers/shape2d/frame-gate-label";
import { TunnelSizeTag } from "@/components/canvas/renderers/shape2d/tunnel-label";
import { PolylineShape } from "./PolylineShape";

interface ShareShapeNodeProps {
  viewportScale: number;
  designPpm: number;
  isDark: boolean;
  isPrimaryPolyline: boolean;
  shape: Shape;
  zmax: number;
  zmin: number;
}

function ShareShapeNodeComponent({
  viewportScale,
  designPpm,
  isDark,
  isPrimaryPolyline,
  shape,
  zmax,
  zmin,
}: ShareShapeNodeProps) {
  const renderRotation =
    shape.rotation + getShapeCanvasRenderRotationOffset(shape);
  return (
    <Group
      x={m2px(shape.kind === "polyline" ? 0 : shape.x, designPpm)}
      y={m2px(shape.kind === "polyline" ? 0 : shape.y, designPpm)}
      rotation={renderRotation}
      listening={false}
    >
      <Group opacity={shape.locked ? 0.58 : 1} listening={false}>
        {renderShape2D(shape, false, designPpm)}
        {shape.kind === "gate" && shape.frameProfile && (
          <FrameGateSizeTag
            viewportScale={viewportScale}
            isDark={isDark}
            ppm={designPpm}
            rotation={renderRotation}
            shape={shape}
          />
        )}
        {shape.kind === "tunnel" && (
          <TunnelSizeTag
            viewportScale={viewportScale}
            isDark={isDark}
            ppm={designPpm}
            rotation={renderRotation}
            shape={shape}
          />
        )}
        {shape.kind === "polyline" && (
          <PolylineShape
            viewportScale={viewportScale}
            designPpm={designPpm}
            isPrimaryPolyline={isPrimaryPolyline}
            path={shape}
            zmax={zmax}
            zmin={zmin}
          />
        )}
      </Group>
      {shape.locked && renderLockedIndicator(shape, false, designPpm)}
    </Group>
  );
}

export const ShapeNode = memo(ShareShapeNodeComponent);
