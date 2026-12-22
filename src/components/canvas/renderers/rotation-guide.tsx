import { useEffect, useRef, useState } from "react";
import { Shape } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Shape as KonvaShape } from "konva/lib/Shape";
import { useReducedMotion } from "framer-motion";
import { useHandleReading, useRotationHint } from "@/store/handle-reading";
import {
  drawRotationDial,
  flatDial,
  rotationDelta,
} from "../editor/rotation-ring-display";

import { ringRadiusPx, taggedRadius } from "../editor/rotation-ring-size";

export interface RotationGuide {
  id: string;
  center: { x: number; y: number };
  footprint: number;
  ppm: number;
  tag?: string;
  offset: number;
  initialRotation: number;
  touch: boolean;
  mobile: boolean;
  inset: number;
  rotating: boolean;
}

const fullCircle = 2 * Math.PI;

export function RotationGuideOverlay({
  isDark,
  onRotateStart,
  rotationGuide: guide,
}: {
  isDark: boolean;
  onRotateStart: (event: KonvaEventObject<MouseEvent | TouchEvent>) => void;
  rotationGuide: RotationGuide;
}) {
  const { id, center, offset, initialRotation, touch, mobile, rotating } =
    guide;
  const [hover, setHover] = useState(false);
  const reading = useHandleReading((r) =>
    r?.kind === "rotation" && r.id === id ? r : null
  );
  const heading = reading?.value ?? initialRotation;
  const dragging = !!reading;
  const hint = !mobile && (rotating || (hover && !dragging));
  useEffect(() => {
    if (!hint) return;
    useRotationHint.setState(id, true);
    return () => {
      if (useRotationHint.getState() === id)
        useRotationHint.setState(null, true);
    };
  }, [hint, id]);

  // Use the same live scale for drawing and picking, including the first frame of a pinch.
  function layout(node: KonvaShape) {
    const stage = node.getStage();
    if (!stage) return null;
    const scale = stage.scaleX();
    const frame = {
      width: stage.width(),
      height: stage.height(),
      inset: guide.inset,
    };
    const origin = {
      x: stage.x() + center.x * scale,
      y: stage.y() + center.y * scale,
    };
    const footprint = guide.footprint * scale;
    const occupied = guide.tag
      ? taggedRadius(footprint, guide.ppm, scale, guide.tag)
      : footprint;
    const radius = ringRadiusPx(occupied, touch, frame);
    return {
      frame,
      left: stage.x(),
      top: stage.y(),
      radius,
      scale,
      dial: flatDial(origin, radius, offset, heading),
    };
  }
  const reduced = useReducedMotion();
  const ring = useRef<KonvaShape>(null);
  const detail = useRef(0);
  useEffect(() => {
    const target = hover || dragging ? 1 : 0;
    if (detail.current === target) return;
    const start = performance.now(),
      from = detail.current;
    let frame: number;
    function fade(now: number) {
      const t = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / 95));
      detail.current = from + (target - from) * t;
      ring.current?.getLayer()?.batchDraw();
      if (t < 1) frame = requestAnimationFrame(fade);
    }
    fade(start);
    return () => cancelAnimationFrame(frame);
  }, [hover, dragging, reduced]);
  return (
    <Shape
      ref={ring}
      name="rotation-ring"
      fill="#000"
      perfectDrawEnabled={false}
      sceneFunc={(context, node) => {
        const geometry = layout(node);
        if (!geometry) return;
        const { dial, radius, scale, frame } = geometry;
        const ctx = context._context;
        ctx.save();
        ctx.scale(1 / scale, 1 / scale);
        ctx.translate(-geometry.left, -geometry.top);
        ctx.beginPath();
        ctx.arc(dial.center.x, dial.center.y, radius, 0, fullCircle);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = isDark ? "#0f172a99" : "#ffffffaa";
        ctx.stroke();
        ctx.lineWidth = 1.2 + detail.current * 0.6;
        ctx.strokeStyle = isDark ? "#f8fafc" : "#425774";
        ctx.globalAlpha = 0.66 + detail.current * 0.34;
        ctx.stroke();
        ctx.globalAlpha = 1;
        drawRotationDial(ctx, dial, {
          heading,
          delta: rotationDelta(initialRotation, heading),
          dragging,
          fine: !!reading?.fine,
          touch,
          hideLabel: mobile,
          dark: isDark,
          detail: detail.current,
          band: dragging ? detail.current : 0,
          chevrons: touch ? 1 : dragging ? 0 : detail.current,
          flat: frame,
        });
        ctx.restore();
      }}
      hitFunc={(ctx, node) => {
        const geometry = layout(node);
        if (!geometry) return;
        const { dial, radius, scale } = geometry;
        const margin = touch ? 13 : 8,
          half = touch ? 26 : 20;
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.scale(1 / scale, 1 / scale);
        ctx.beginPath();
        ctx.arc(0, 0, radius + margin, 0, fullCircle);
        ctx.moveTo(radius - margin, 0);
        ctx.arc(0, 0, radius - margin, 0, fullCircle, true);
        ctx.rect(
          dial.grip.x - dial.center.x - half,
          dial.grip.y - dial.center.y - half,
          2 * half,
          2 * half
        );
        ctx.fillShape(node);
        ctx.restore();
      }}
      onMouseEnter={(e) => {
        setHover(true);
        const container = e.target.getStage()?.container();
        if (container) container.style.cursor = dragging ? "grabbing" : "grab";
      }}
      onMouseLeave={(e) => {
        setHover(false);
        const container = e.target.getStage()?.container();
        if (container && !dragging) container.style.cursor = "";
      }}
      onMouseDown={(e) => {
        if (e.evt.button === 0) onRotateStart(e);
      }}
      onTouchStart={onRotateStart}
      onTap={(e) => {
        e.cancelBubble = true;
      }}
      onClick={(e) => {
        e.cancelBubble = true;
      }}
    />
  );
}
