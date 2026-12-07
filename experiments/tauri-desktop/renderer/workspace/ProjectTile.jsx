import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, FolderOpen, Ruler, TriangleAlert } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { formatCompactFieldSize } from "@/lib/track/units";
import { designToSvg } from "@/lib/export/exportSvg";
import { parseDesign } from "@/lib/track/design";

export function ProjectTile({
  project,
  design,
  onOpen,
  disabled = false,
  children,
}) {
  const t = useTranslations("editor.desktopWorkspace");
  const locale = useLocale();
  const theme = useTheme();
  const { unitSystem } = useMeasurementUnitSystem();
  const preview = useMemo(
    () =>
      design
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(designToSvg(parseDesign(design), theme))}`
        : undefined,
    [design, theme]
  );
  const date = new Date(project.updatedAt).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  });
  const count = design?.shapes.length ?? project.shapeCount;
  return (
    <article className="project-tile">
      <button
        className="project-open"
        aria-label={t("openProject", { title: project.title })}
        disabled={disabled}
        onClick={onOpen}
      >
        <div className="project-preview">
          {preview ? (
            // oxlint-disable-next-line nextjs/no-img-element -- bundled SVG needs no image service
            <img src={preview} alt="" loading="lazy" />
          ) : (
            <FolderOpen
              size={36}
              aria-hidden="true"
              className="project-preview-placeholder"
            />
          )}
          {design &&
            (design.mapReference ||
              design.shapes.some((shape) => shape.appearance)) && (
              <span
                className="project-online-note"
                title={t("onlineResourcesHelp")}
              >
                <TriangleAlert size={12} aria-hidden="true" />
                {t("onlineResources")}
              </span>
            )}
          {design && (
            <span className="project-field-size">
              <Ruler size={12} aria-hidden="true" />
              {formatCompactFieldSize(
                design.field.width,
                design.field.height,
                unitSystem
              )}
            </span>
          )}
          <span className="project-open-hint" aria-hidden="true">
            <ArrowUpRight size={18} />
          </span>
        </div>
        <strong>{project.title || t("untitled")}</strong>
        <span className="project-details">
          {typeof count === "number"
            ? t("projectMetadata", { count, date })
            : date}
        </span>
      </button>
      {children}
    </article>
  );
}
