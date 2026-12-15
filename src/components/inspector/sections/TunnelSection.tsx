import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useTranslations } from "use-intl";
import { getTunnelLayout } from "@trackdraw/schema/geometry/tunnel";
import { MeasurementNum, Row, Section } from "@/components/inspector/shared";
import { Button } from "@/components/ui/button";
import { buildCatalogTypePatch } from "@/lib/editor/catalog-type-patch";
import {
  getCatalogEntriesByKind,
  getTrackElementCatalogIdentity,
} from "@/lib/track/elements/catalog";
import { normalizeRotationDegrees } from "@/lib/track/orientation";
import { TUNNEL_DEFAULT_COLOR } from "@/lib/track/shape2d";
import { getTunnelProfilePatch, TUNNEL_MIN_SIZE } from "@/lib/track/tunnel";
import {
  formatMeasurementInputValue,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { Shape, TunnelProfile, TunnelShape } from "@/lib/types";

const TUNNEL_PROFILES: TunnelProfile[] = ["rectangle", "round", "hexagon"];

type FocusedField = "width" | "height" | "length" | null;

interface TunnelSectionProps {
  defaultOpen?: boolean;
  shape: TunnelShape;
  unitLabel: string;
  unitSystem: MeasurementUnitSystem;
  updateShape: (id: string, patch: Partial<Shape>) => void;
}

/**
 * Tiny Whoop tunnels: profile switch, an oblique sketch of the clear opening
 * and travel length, the three sizes and a swap of entry and exit.
 */
export function TunnelSection({
  defaultOpen = true,
  shape,
  unitLabel,
  unitSystem,
  updateShape,
}: TunnelSectionProps) {
  const t = useTranslations("inspector");
  const [focused, setFocused] = useState<FocusedField>(null);
  const layout = getTunnelLayout(shape);
  const profile = layout.profile;
  const disabled = shape.locked;

  const focusProps = (field: FocusedField) => ({
    onFocus: () => setFocused(field),
    onBlur: () => setFocused((current) => (current === field ? null : current)),
  });

  const changeProfile = (next: TunnelProfile) => {
    const patch: Partial<TunnelShape> = getTunnelProfilePatch(shape, next);
    // A tunnel placed from the catalog follows its matching preset, so the
    // inspector, Race Pack and share view name the new profile.
    const catalog = getTrackElementCatalogIdentity(shape.meta);
    const entry = getCatalogEntriesByKind("tunnel").find(
      (candidate) =>
        candidate.defaultShape.kind === "tunnel" &&
        candidate.defaultShape.profile === next
    );
    if (catalog && entry) {
      const catalogPatch = buildCatalogTypePatch(shape, entry.id);
      if (catalogPatch) patch.meta = catalogPatch.meta;
    }
    updateShape(shape.id, patch);
  };

  const updateSize = (value: number) =>
    updateShape(
      shape.id,
      profile === "rectangle"
        ? { width: value }
        : { width: value, height: value }
    );

  const sizeLabel =
    profile === "round"
      ? t("tunnel.diameterLabel", { unit: unitLabel })
      : profile === "hexagon"
        ? t("tunnel.acrossFlatsLabel", { unit: unitLabel })
        : t("dimensions.widthLabel", { unit: unitLabel });

  return (
    <Section title={t("tunnel.sectionTitle")} defaultOpen={defaultOpen}>
      <Row label={t("tunnel.shapeLabel")}>
        <div
          className="border-border/50 bg-background grid grid-cols-3 overflow-hidden rounded-md border p-0.5"
          role="group"
          aria-label={t("tunnel.shapeAriaLabel")}
        >
          {TUNNEL_PROFILES.map((option) => {
            const active = option === profile;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => {
                  if (!active) changeProfile(option);
                }}
                className={`min-h-9 rounded-[5px] px-2 text-[13px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-60 lg:min-h-9 ${
                  active
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted-foreground hover:bg-muted/55 hover:text-foreground"
                }`}
              >
                {t(`tunnel.profiles.${option}`)}
              </button>
            );
          })}
        </div>
      </Row>

      <div className="pt-2 pb-1">
        <TunnelSketch
          color={shape.color ?? TUNNEL_DEFAULT_COLOR}
          focused={focused}
          layout={layout}
          unitSystem={unitSystem}
        />
      </div>

      {profile === "rectangle" ? (
        <Row label={t("tunnel.openingLabel")}>
          <div className="grid grid-cols-2 gap-2">
            <label className="min-w-0" {...focusProps("width")}>
              <span className="text-muted-foreground/65 mb-1 block text-[12px] font-semibold tracking-[0.12em] uppercase">
                {t("tunnel.widthLabel")}
              </span>
              <MeasurementNum
                ariaLabel={t("dimensions.widthLabel", { unit: unitLabel })}
                valueMeters={layout.width}
                unitSystem={unitSystem}
                onChange={updateSize}
                minMeters={TUNNEL_MIN_SIZE}
              />
            </label>
            <label className="min-w-0" {...focusProps("height")}>
              <span className="text-muted-foreground/65 mb-1 block text-[12px] font-semibold tracking-[0.12em] uppercase">
                {t("tunnel.heightLabel")}
              </span>
              <MeasurementNum
                ariaLabel={t("dimensions.heightLabel", { unit: unitLabel })}
                valueMeters={layout.height}
                unitSystem={unitSystem}
                onChange={(value) => updateShape(shape.id, { height: value })}
                minMeters={TUNNEL_MIN_SIZE}
              />
            </label>
          </div>
        </Row>
      ) : (
        <div {...focusProps("width")}>
          <Row label={sizeLabel}>
            <MeasurementNum
              valueMeters={layout.width}
              unitSystem={unitSystem}
              onChange={updateSize}
              minMeters={TUNNEL_MIN_SIZE}
            />
          </Row>
        </div>
      )}

      <div {...focusProps("length")}>
        <Row label={t("tunnel.lengthLabel", { unit: unitLabel })}>
          <MeasurementNum
            valueMeters={layout.length}
            unitSystem={unitSystem}
            onChange={(value) => updateShape(shape.id, { length: value })}
            minMeters={TUNNEL_MIN_SIZE}
          />
        </Row>
      </div>

      <Row label={t("tunnel.directionLabel")}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-full lg:h-9"
          disabled={disabled}
          onClick={() =>
            updateShape(shape.id, {
              rotation: normalizeRotationDegrees(shape.rotation + 180),
            })
          }
        >
          <ArrowLeftRight className="size-3.5" aria-hidden="true" />
          {t("tunnel.swapEntryExit")}
        </Button>
      </Row>
    </Section>
  );
}

const SKETCH_WIDTH = 260;
const SKETCH_HEIGHT = 162;
const SKETCH_FLOOR = 140;
/** Oblique depth direction: up and to the right. */
const DEPTH_X = Math.cos(Math.PI / 6);
const DEPTH_Y = -Math.sin(Math.PI / 6);
const DEPTH_FACTOR = 0.55;
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function TunnelSketch({
  color,
  focused,
  layout,
  unitSystem,
}: {
  color: string;
  focused: FocusedField;
  layout: ReturnType<typeof getTunnelLayout>;
  unitSystem: MeasurementUnitSystem;
}) {
  const t = useTranslations("inspector");
  const value = (meters: number) =>
    formatMeasurementInputValue(meters, unitSystem);

  // Fit the front section plus the receding length inside the sketch.
  const depthMeters = layout.length * DEPTH_FACTOR;
  const scale = Math.min(
    150 / (layout.outerWidth + depthMeters * DEPTH_X),
    112 / (layout.outerHeight + depthMeters * -DEPTH_Y)
  );
  const frontLeft =
    (SKETCH_WIDTH - (layout.outerWidth + depthMeters * DEPTH_X) * scale) / 2 +
    6;
  const originX = frontLeft + (layout.outerWidth / 2) * scale;
  const dx = depthMeters * DEPTH_X * scale;
  const dy = depthMeters * DEPTH_Y * scale;
  const px = (x: number) => originX + x * scale;
  const py = (y: number) => SKETCH_FLOOR - y * scale;
  const ring = (points: { x: number; y: number }[], ox = 0, oy = 0) =>
    `M${points
      .map((p) => `${(px(p.x) + ox).toFixed(1)} ${(py(p.y) + oy).toFixed(1)}`)
      .join(" L")} Z`;

  // Silhouette edges from front to back at the outer extremes.
  const outerXs = layout.outer.map((p) => p.x);
  const outerYs = layout.outer.map((p) => p.y);
  const left = Math.min(...outerXs);
  const right = Math.max(...outerXs);
  const top = Math.max(...outerYs);
  const topPoint = layout.outer.reduce((best, p) => (p.y > best.y ? p : best));
  const rightPoint = layout.outer.reduce((best, p) =>
    p.x > best.x ? p : best
  );
  const bottomRight = { x: right, y: 0 };

  const muted = "currentColor";
  const accent = color;
  const arrowId = (name: string) => `tunnel-arrow-${name}`;
  const lengthActive = focused === "length";
  const widthActive = focused === "width";
  const heightActive = focused === "height";

  const lengthText = value(layout.length);
  const lengthX1 = px(right) + 8;
  const lengthY1 = py(0) + 2;
  const labelWidth = Math.max(36, lengthText.length * 7 + 10);
  const centerX = px(0);
  const centerY = py(layout.centerY);

  return (
    <svg
      viewBox={`0 0 ${SKETCH_WIDTH} ${SKETCH_HEIGHT}`}
      width="100%"
      height={156}
      role="img"
      aria-label={t("tunnel.sketchAriaLabel", {
        width: value(layout.width),
        height: value(layout.height),
        length: value(layout.length),
      })}
      className="text-muted-foreground block"
    >
      <defs>
        {(
          [
            ["accent", accent, 7],
            ["muted", "currentColor", 6],
          ] as const
        ).map(([name, fill, size]) => (
          <marker
            key={name}
            id={arrowId(name)}
            viewBox="0 0 8 8"
            refX="4"
            refY="4"
            markerWidth={size}
            markerHeight={size}
            orient="auto-start-reverse"
          >
            <path d="M0 0 L8 4 L0 8 z" fill={fill} />
          </marker>
        ))}
        <marker
          id={arrowId("fly")}
          viewBox="0 0 8 8"
          refX="6"
          refY="4"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M0 0 L8 4 L0 8 z" fill={accent} />
        </marker>
      </defs>

      <line
        x1="8"
        y1={SKETCH_FLOOR}
        x2={SKETCH_WIDTH - 8}
        y2={SKETCH_FLOOR}
        stroke={muted}
        strokeOpacity={0.6}
        strokeWidth={1.2}
      />

      {/* Back opening, seen through the tunnel. */}
      <path
        d={ring(layout.inner, dx, dy)}
        fill="none"
        stroke={muted}
        strokeOpacity={0.45}
        strokeDasharray="3 3"
      />
      {/* Body: the back section and the silhouette edges. */}
      <path
        d={`${ring(layout.outer, dx, dy)} M${px(topPoint.x).toFixed(1)} ${py(topPoint.y).toFixed(1)} l${dx.toFixed(1)} ${dy.toFixed(1)} M${px(rightPoint.x).toFixed(1)} ${py(rightPoint.y).toFixed(1)} l${dx.toFixed(1)} ${dy.toFixed(1)} M${px(bottomRight.x).toFixed(1)} ${py(0).toFixed(1)} l${dx.toFixed(1)} ${dy.toFixed(1)} M${px(left).toFixed(1)} ${py(top).toFixed(1)} l${dx.toFixed(1)} ${dy.toFixed(1)}`}
        fill={accent}
        fillOpacity={0.14}
        stroke={accent}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      {/* Front section with its clear opening. */}
      <path
        d={`${ring(layout.outer)} ${ring(layout.inner)}`}
        fill={accent}
        fillOpacity={0.26}
        fillRule="evenodd"
        stroke={accent}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      {/* Flight path through the tunnel. */}
      <line
        x1={centerX - dx * 0.35}
        y1={centerY - dy * 0.35}
        x2={centerX + dx * 1.25}
        y2={centerY + dy * 1.25}
        stroke={accent}
        strokeWidth={1.6}
        strokeDasharray="5 4"
        markerEnd={`url(#${arrowId("fly")})`}
      />

      {/* Opening width (diameter, across flats) under the front. */}
      <line
        x1={px(-layout.clearWidth / 2)}
        y1={SKETCH_FLOOR + 7}
        x2={px(layout.clearWidth / 2)}
        y2={SKETCH_FLOOR + 7}
        stroke={widthActive ? accent : muted}
        strokeOpacity={widthActive ? 1 : 0.7}
        strokeWidth={widthActive ? 1.6 : 1}
        markerStart={`url(#${arrowId(widthActive ? "accent" : "muted")})`}
        markerEnd={`url(#${arrowId(widthActive ? "accent" : "muted")})`}
      />
      <text
        x={centerX}
        y={SKETCH_FLOOR + 19}
        textAnchor="middle"
        fontSize={10}
        fontWeight={widthActive ? 600 : 400}
        fill={widthActive ? accent : "currentColor"}
        fontFamily={MONO}
      >
        {layout.profile === "round"
          ? `Ø ${value(layout.width)}`
          : value(layout.width)}
      </text>

      {/* Opening height on the left of the front. */}
      {layout.profile === "rectangle" ? (
        <g>
          <line
            x1={px(left) - 10}
            y1={py(layout.thick + layout.height) + 2}
            x2={px(left) - 10}
            y2={py(layout.thick) - 2}
            stroke={heightActive ? accent : muted}
            strokeOpacity={heightActive ? 1 : 0.7}
            strokeWidth={heightActive ? 1.6 : 1}
            markerStart={`url(#${arrowId(heightActive ? "accent" : "muted")})`}
            markerEnd={`url(#${arrowId(heightActive ? "accent" : "muted")})`}
          />
          <text
            x={px(left) - 16}
            y={centerY + 3.5}
            textAnchor="end"
            fontSize={10}
            fontWeight={heightActive ? 600 : 400}
            fill={heightActive ? accent : "currentColor"}
            fontFamily={MONO}
          >
            {value(layout.height)}
          </text>
        </g>
      ) : null}

      {/* Travel length along the bottom edge. */}
      <line
        x1={lengthX1}
        y1={lengthY1}
        x2={lengthX1 + dx}
        y2={lengthY1 + dy}
        stroke={lengthActive ? accent : muted}
        strokeOpacity={lengthActive ? 1 : 0.7}
        strokeWidth={lengthActive ? 1.6 : 1}
        markerStart={`url(#${arrowId(lengthActive ? "accent" : "muted")})`}
        markerEnd={`url(#${arrowId(lengthActive ? "accent" : "muted")})`}
      />
      <rect
        x={lengthX1 + dx * 0.5 + 6}
        y={lengthY1 + dy * 0.5 - 2}
        width={labelWidth}
        height={19}
        rx={4}
        fill={lengthActive ? accent : "var(--background)"}
        stroke={lengthActive ? "none" : "currentColor"}
        strokeOpacity={0.35}
      />
      <text
        x={lengthX1 + dx * 0.5 + 6 + labelWidth / 2}
        y={lengthY1 + dy * 0.5 + 11.5}
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill={lengthActive ? "#ffffff" : "currentColor"}
        fontFamily={MONO}
      >
        {lengthText}
      </text>
    </svg>
  );
}
