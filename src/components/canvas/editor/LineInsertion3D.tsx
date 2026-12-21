import { Plus } from "lucide-react";
import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { POLYLINE_3D_HEIGHT_OFFSET } from "@/lib/track/constants";
import {
  nearestRaceLinePoint,
  type Insertion,
} from "@/lib/track/race-line-points";
import type { PolylineShape } from "@/lib/types";
import { useEditor } from "@/store/editor";

export function LineInsertion3D({
  path,
  children,
}: {
  path: PolylineShape;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<Insertion | null>(null);
  const press = useRef<{ x: number; y: number; timer?: number } | null>(null);
  function cancel() {
    window.clearTimeout(press.current?.timer);
    press.current = null;
  }
  useEffect(() => {
    window.addEventListener("pointerup", cancel);
    window.addEventListener("pointercancel", cancel);
    return () => {
      cancel();
      window.removeEventListener("pointerup", cancel);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [path]);
  function hit(event: ThreeEvent<PointerEvent>) {
    const { x, y, z } = event.point;
    const point = { x, y: z, z: y - POLYLINE_3D_HEIGHT_OFFSET };
    if (
      path.points.some(
        (p) =>
          Math.hypot(p.x - point.x, p.y - point.y, (p.z ?? 0) - point.z) < 0.35
      )
    )
      return null;
    return nearestRaceLinePoint(path, point);
  }
  function insert(target: Insertion) {
    const idx = target.segmentIndex + 1;
    const editor = useEditor.getState();
    editor.insertPolylinePoint(path.id, idx, target.point);
    editor.setVertexSelection({ shapeId: path.id, idx });
    setTarget(null);
    cancel();
  }
  return (
    <group
      onPointerMove={(event) => {
        if (
          press.current &&
          Math.hypot(
            event.clientX - press.current.x,
            event.clientY - press.current.y
          ) > 5
        )
          cancel();
        if (event.pointerType === "mouse" && !event.buttons)
          setTarget(hit(event));
      }}
      onPointerOut={() => {
        setTarget(null);
        cancel();
      }}
      onPointerDown={(event) => {
        if (
          event.button !== 0 ||
          event.shiftKey ||
          event.metaKey ||
          event.ctrlKey
        )
          return;
        const target = hit(event);
        if (!target) return;
        cancel();
        press.current = { x: event.clientX, y: event.clientY };
        if (event.pointerType === "touch")
          press.current.timer = window.setTimeout(() => insert(target), 480);
      }}
      onPointerUp={(event) => {
        if (!press.current || event.pointerType === "touch") return;
        const target = hit(event);
        if (target) insert(target);
      }}
    >
      {children}
      {target && (
        <Html
          center
          style={{ pointerEvents: "none" }}
          zIndexRange={[8, 0]}
          position={[
            target.point.x,
            (target.point.z ?? 0) + POLYLINE_3D_HEIGHT_OFFSET,
            target.point.y,
          ]}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none grid size-5 place-items-center rounded-full border-[1.5px] border-white bg-[#2465f5] text-white shadow-sm"
          >
            <Plus size={14} strokeWidth={2.75} />
          </div>
        </Html>
      )}
    </group>
  );
}
