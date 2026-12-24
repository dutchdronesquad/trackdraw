import { canvasControlGroup } from "../control-styles";
import { CanvasControlButton } from "../CanvasControlButton";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { Focus, Grid2x2, Scan } from "lucide-react";
import { TooltipProvider } from "@/components/AppTooltip";
import type { FrameTrack } from "./OrbitCamera";
import { cn } from "@/lib/utils";
import { useTranslations } from "use-intl";

export function FieldWatermark({
  fw,
  fh,
  isDark,
}: {
  fw: number;
  fh: number;
  isDark: boolean;
}) {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);
  const [aspect, setAspect] = useState(799 / 200);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      const scale = 3;
      const sourceW = img.naturalWidth || 799;
      const sourceH = img.naturalHeight || 200;
      const w = sourceW * scale;
      const h = sourceH * scale;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = isDark ? 0.12 : 0.06;
      ctx.drawImage(img, 0, 0, w, h);
      const tex = new THREE.CanvasTexture(canvas);
      setTexture((previous) => {
        previous?.dispose();
        return tex;
      });
      setAspect(sourceW / sourceH);
    };
    img.src = `/assets/brand/trackdraw-logo-mono-${isDark ? "darkbg" : "lightbg"}.svg`;

    return () => {
      active = false;
    };
  }, [isDark]);

  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture) return null;
  const planeW = Math.min(fw * 0.55, fh * 0.55 * aspect);
  const planeH = planeW / aspect;

  return (
    <mesh position={[fw / 2, 0.015, fh / 2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[planeW, planeH]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Camera actions sit as one group in the top-right corner.
 * Home fits the course, top view looks straight down like the
 * 2D plan, and "." focuses the selected item.
 */
export function CameraFramingOverlay({
  active,
  disabled,
  focusItemId,
  onFrame,
}: {
  active: boolean;
  disabled: boolean;
  focusItemId?: string;
  onFrame: FrameTrack;
}) {
  const t = useTranslations("editor.preview3dOverlay");

  useEffect(() => {
    if (!active || disabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTypingTarget(event.target)
      )
        return;
      if (event.key === "Home") {
        event.preventDefault();
        onFrame();
      } else if (event.key === "." && focusItemId) {
        event.preventDefault();
        onFrame(focusItemId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, disabled, focusItemId, onFrame]);

  return (
    <TooltipProvider delayDuration={300}>
      <div
        role="group"
        aria-label={t("camera")}
        className={cn(
          canvasControlGroup,
          "top-3 right-3 z-20 flex-col gap-0.5"
        )}
      >
        <CanvasControlButton
          disabled={disabled}
          icon={<Scan className="size-4" aria-hidden="true" />}
          label={t("fitCourse")}
          shortcut={t("fitCourseShortcut")}
          onClick={() => onFrame()}
        />
        <CanvasControlButton
          disabled={disabled}
          icon={<Grid2x2 className="size-4" aria-hidden="true" />}
          label={t("topView")}
          onClick={() => onFrame(undefined, "top")}
        />
        {focusItemId ? (
          <CanvasControlButton
            disabled={disabled}
            icon={<Focus className="size-4" aria-hidden="true" />}
            label={t("focusItem")}
            shortcut="."
            onClick={() => onFrame(focusItemId)}
          />
        ) : null}
      </div>
    </TooltipProvider>
  );
}
