import { Grid3x3, Hash, Goal, ChartArea } from "lucide-react";
import { useTranslations } from "use-intl";
import {
  useEnvironmentMode,
  usePlanningGrid,
  usePresentationStore,
  isIndoor,
} from "@/store/presentation";
import { findLocation } from "@/lib/track/locations";
import { GroundMarkerSettings } from "./ground-marker-controls";
import { OverlayToggle } from "./overlay-toggle";

export function SafetyNetsToggle({
  drawer,
  showLabel,
}: {
  drawer?: boolean;
  showLabel?: boolean;
}) {
  const mode = useEnvironmentMode();
  const t = useTranslations("editor.preview3dOverlay");
  const nets = usePresentationStore((s) => s.safetyNets);
  const setNets = usePresentationStore((s) => s.setSafetyNets);
  if (!findLocation(mode)?.aids.includes("safetyNets")) return null;
  return (
    <OverlayToggle
      icon={Goal}
      label={t("safetyNets")}
      pressed={nets}
      onChange={setNets}
      drawer={drawer}
      showLabel={showLabel}
    />
  );
}

export function OverlayControls({
  preview,
  showNumbers,
  onShowNumbers,
  drawer,
}: {
  preview: boolean;
  showNumbers: boolean;
  onShowNumbers: (value: boolean) => void;
  drawer?: boolean;
}) {
  const t = useTranslations("editor");
  const mode = useEnvironmentMode();
  const curtain = usePresentationStore((s) => s.raceLineCurtain);
  const setCurtain = usePresentationStore((s) => s.setRaceLineCurtain);
  const grid = usePlanningGrid();
  const setGrid = usePresentationStore((s) =>
    isIndoor(mode) ? s.setHallGrid : s.setOutdoorGrid
  );
  return (
    <>
      <OverlayToggle
        icon={Hash}
        label={t("mobilePanels.viewControls.controls.obstacleNumbers.label")}
        pressed={showNumbers}
        onChange={onShowNumbers}
        drawer={drawer}
      />
      {preview && (
        <>
          <OverlayToggle
            icon={ChartArea}
            label={t("preview3dOverlay.raceLineCurtain")}
            pressed={curtain}
            onChange={setCurtain}
            drawer={drawer}
          />
          <GroundMarkerSettings drawer={drawer} />
          {mode !== "design" && (
            <OverlayToggle
              icon={Grid3x3}
              label={t("preview3dOverlay.environmentPlanningGrid")}
              pressed={grid}
              onChange={setGrid}
              drawer={drawer}
            />
          )}
          <SafetyNetsToggle drawer={drawer} />
        </>
      )}
    </>
  );
}
