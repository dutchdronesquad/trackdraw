import { RefreshCw } from "lucide-react";
import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { getRaceLineProfile } from "@/lib/track/race-line-profile";
import { formatMeasurement } from "@/lib/track/units";
import { useEditor } from "@/store/editor";
import { DockBar, DockPill, DockTitle } from "./parts";
import type { DockControls } from "./types";

export function DrawPanel({ controls }: { controls: DockControls }) {
  const t = useTranslations("editor.mobileDock");
  const { unitSystem } = useMeasurementUnitSystem();
  const design = useEditor((state) => state.track.design);
  const points = useEditor((state) => state.ui.draftPath);
  const count = points.length;
  const length = useMemo(
    () =>
      points.length < 2
        ? 0
        : getRaceLineProfile(design, {
            id: "draft",
            kind: "polyline",
            x: 0,
            y: 0,
            rotation: 0,
            points,
            smooth: true,
          }).length,
    [design, points]
  );
  return (
    <div className="dock-side:flex dock-side:flex-1 dock-side:pt-1.5 pt-3">
      <DockBar
        canUndo={count > 0}
        undo={controls.undo}
        undoLabel={t("undoPoint")}
        done={
          count > 1
            ? { onClick: () => controls.finishDrawing() }
            : {
                label: t("cancel"),
                quiet: true,
                onClick: controls.cancelDrawing,
              }
        }
      >
        <DockTitle
          title={count ? t("drawing.points", { count }) : t("drawing.title")}
          detail={
            count
              ? formatMeasurement(length, unitSystem, { precision: 0 })
              : t("drawing.hint")
          }
        />
        {count > 2 && (
          <DockPill onClick={() => controls.finishDrawing(true)}>
            <RefreshCw aria-hidden />
            {t("drawing.close")}
          </DockPill>
        )}
      </DockBar>
    </div>
  );
}
