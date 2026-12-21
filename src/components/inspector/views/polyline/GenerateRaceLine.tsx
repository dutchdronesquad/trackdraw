import { useTranslations } from "use-intl";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { InspectorActionButton } from "@/components/inspector/InspectorActionButton";
import { isNumberedObstacle } from "@/lib/track/obstacleNumbering";
import type {
  Shape,
  TrackDesign,
  PolylineShape,
  ShapeDraft,
} from "@/lib/types";
import {
  generateRaceLineDraft,
  isGeneratedRaceLine,
  type GeneratedRouteWarning,
} from "@/lib/track/generated-route";
function summarizeGeneratedRouteWarnings(
  warnings: GeneratedRouteWarning[],
  t: ReturnType<typeof useTranslations<"inspector">>
): string {
  const unsupportedCount = warnings.filter(
    (warning) => warning.type === "unsupported-shape"
  ).length;
  const tooFewObstacles = warnings.some(
    (warning) => warning.type === "too-few-obstacles"
  );
  const closeObstacleCount = warnings.filter(
    (warning) => warning.type === "close-obstacles"
  ).length;

  const parts: string[] = [];
  if (unsupportedCount > 0) {
    parts.push(
      t("routeNumbering.generate.warnings.unsupportedShapes", {
        count: unsupportedCount,
      })
    );
  }
  if (tooFewObstacles) {
    parts.push(t("routeNumbering.generate.warnings.tooFewObstacles"));
  }
  if (closeObstacleCount > 0) {
    parts.push(
      t("routeNumbering.generate.warnings.closeObstacles", {
        count: closeObstacleCount,
      })
    );
  }

  return parts.join(" ");
}

export function GenerateRaceLine({
  design,
  shapes,
  addShape,
  removeShapes,
  setSelection,
}: {
  design: TrackDesign;
  shapes: Shape[];
  addShape: (draft: ShapeDraft<PolylineShape>) => string;
  removeShapes: (ids: string[]) => void;
  setSelection: (ids: string[]) => void;
}) {
  const t = useTranslations("inspector");

  const generatedRaceLine = shapes.find(isGeneratedRaceLine) ?? null;
  const hasGeneratedRaceLine = Boolean(generatedRaceLine);
  function handleGenerateRaceLine() {
    const { draft, report: genReport } = generateRaceLineDraft(design);
    if (!draft) {
      toast.error(t("routeNumbering.generate.errors.noObstacles"));
      return;
    }

    if (generatedRaceLine) {
      removeShapes([generatedRaceLine.id]);
    }

    const newId = addShape(draft);
    setSelection([newId]);

    const warningText = summarizeGeneratedRouteWarnings(genReport.warnings, t);
    toast.success(
      warningText
        ? `${t("routeNumbering.generate.success")} ${warningText}`
        : t("routeNumbering.generate.success")
    );
  }

  if (!shapes.some(isNumberedObstacle)) return null;

  return (
    <InspectorActionButton
      type="button"
      className="w-full"
      onClick={handleGenerateRaceLine}
    >
      <Sparkles />
      {hasGeneratedRaceLine
        ? t("routeNumbering.generate.regenerateButton")
        : t("routeNumbering.generate.button")}
    </InspectorActionButton>
  );
}
