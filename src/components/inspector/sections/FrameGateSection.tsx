import { useState } from "react";
import { useTranslations } from "use-intl";
import { getFrameGateLayout } from "@trackdraw/schema/geometry/frame-gate";
import { MeasurementNum, Row, Section } from "@/components/inspector/shared";
import {
  FRAME_GATE_MIN_SIZE,
  getFrameProfilePatch,
} from "@/lib/track/frame-gate";
import {
  formatMeasurementInputValue,
  type MeasurementUnitSystem,
} from "@/lib/track/units";
import type { GateFrameProfile, GateShape, Shape } from "@/lib/types";

const FRAME_PROFILES: GateFrameProfile[] = ["rectangle", "hoop", "hexagon"];
const MIN_FRAME_THICKNESS = 0.005;
const SKETCH_ACCENT = "#3b82f6";

type FocusedField = "size" | "height" | "thick" | "elevation" | null;

interface FrameGateSectionProps {
  defaultOpen?: boolean;
  shape: GateShape & { frameProfile: GateFrameProfile };
  unitLabel: string;
  unitSystem: MeasurementUnitSystem;
  updateShape: (id: string, patch: Partial<Shape>) => void;
}

/**
 * Closed Tiny Whoop frames: shape switch, a front-view sketch of the clear
 * opening, the size that defines the opening and the frame itself.
 */
export function FrameGateSection({
  defaultOpen = true,
  shape,
  unitLabel,
  unitSystem,
  updateShape,
}: FrameGateSectionProps) {
  const t = useTranslations("inspector");
  const [focused, setFocused] = useState<FocusedField>(null);
  const layout = getFrameGateLayout(shape);
  const profile = shape.frameProfile;
  const disabled = shape.locked;

  const focusProps = (field: FocusedField) => ({
    onFocus: () => setFocused(field),
    onBlur: () => setFocused((current) => (current === field ? null : current)),
  });

  const updateSize = (value: number) =>
    updateShape(
      shape.id,
      profile === "rectangle"
        ? { width: value }
        : { width: value, height: value }
    );

  const sizeLabel =
    profile === "hoop"
      ? t("frameGate.diameterLabel", { unit: unitLabel })
      : profile === "hexagon"
        ? t("frameGate.acrossFlatsLabel", { unit: unitLabel })
        : t("dimensions.widthLabel", { unit: unitLabel });

  return (
    <Section title={t("frameGate.sectionTitle")} defaultOpen={defaultOpen}>
      <Row label={t("frameGate.shapeLabel")}>
        <div
          className="border-border/50 bg-background grid grid-cols-3 overflow-hidden rounded-md border p-0.5"
          role="group"
          aria-label={t("frameGate.shapeAriaLabel")}
        >
          {FRAME_PROFILES.map((option) => {
            const active = option === profile;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => {
                  if (active) return;
                  updateShape(shape.id, getFrameProfilePatch(shape, option));
                }}
                className={`min-h-9 rounded-[5px] px-2 text-[13px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-60 lg:min-h-9 ${
                  active
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted-foreground hover:bg-muted/55 hover:text-foreground"
                }`}
              >
                {t(`frameGate.profiles.${option}`)}
              </button>
            );
          })}
        </div>
      </Row>

      <div className="pt-2 pb-1">
        <FrameGateSketch
          color={shape.color ?? SKETCH_ACCENT}
          focused={focused}
          layout={layout}
          profile={profile}
          unitSystem={unitSystem}
        />
      </div>

      <div {...focusProps("size")}>
        <Row label={sizeLabel}>
          <MeasurementNum
            valueMeters={layout.width}
            unitSystem={unitSystem}
            onChange={updateSize}
            minMeters={FRAME_GATE_MIN_SIZE}
          />
        </Row>
      </div>
      {profile === "rectangle" ? (
        <div {...focusProps("height")}>
          <Row label={t("dimensions.heightLabel", { unit: unitLabel })}>
            <MeasurementNum
              valueMeters={layout.height}
              unitSystem={unitSystem}
              onChange={(value) => updateShape(shape.id, { height: value })}
              minMeters={FRAME_GATE_MIN_SIZE}
            />
          </Row>
        </div>
      ) : null}

      <Row label={t("frameGate.frameLabel")}>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0" {...focusProps("thick")}>
            <span className="text-muted-foreground/65 mb-1 block text-[12px] font-semibold tracking-[0.12em] uppercase">
              {t("frameGate.thicknessLabel")}
            </span>
            <MeasurementNum
              ariaLabel={t("dimensions.thicknessLabel", { unit: unitLabel })}
              valueMeters={layout.thick}
              unitSystem={unitSystem}
              onChange={(value) =>
                updateShape(shape.id, {
                  thick: value,
                  // The opening never sits below the frame itself.
                  elevation: Math.max(layout.elevation, value),
                })
              }
              minMeters={MIN_FRAME_THICKNESS}
            />
          </label>
          <label className="min-w-0" {...focusProps("elevation")}>
            <span className="text-muted-foreground/65 mb-1 block text-[12px] font-semibold tracking-[0.12em] uppercase">
              {t("frameGate.offFloorLabel")}
            </span>
            <MeasurementNum
              ariaLabel={t("frameGate.offFloorAriaLabel", { unit: unitLabel })}
              valueMeters={layout.elevation}
              unitSystem={unitSystem}
              onChange={(value) => updateShape(shape.id, { elevation: value })}
              minMeters={layout.thick}
            />
          </label>
        </div>
      </Row>
    </Section>
  );
}

const SKETCH_WIDTH = 260;
const SKETCH_HEIGHT = 162;
const SKETCH_FLOOR = 156;
const SKETCH_TOP = 24;
const SKETCH_CENTER_X = 112;
const SKETCH_MAX_FRAME_WIDTH = 170;
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function FrameGateSketch({
  color,
  focused,
  layout,
  profile,
  unitSystem,
}: {
  color: string;
  focused: FocusedField;
  layout: ReturnType<typeof getFrameGateLayout>;
  profile: GateFrameProfile;
  unitSystem: MeasurementUnitSystem;
}) {
  const t = useTranslations("inspector");
  const value = (meters: number) =>
    formatMeasurementInputValue(meters, unitSystem);

  // Fit the whole frame and its opening height above the floor line.
  const scale = Math.min(
    SKETCH_MAX_FRAME_WIDTH / layout.outerWidth,
    (SKETCH_FLOOR - SKETCH_TOP) / layout.topY
  );
  const px = (x: number) => SKETCH_CENTER_X + x * scale;
  const py = (y: number) => SKETCH_FLOOR - y * scale;
  const contour = (points: { x: number; y: number }[]) =>
    `M${points.map((p) => `${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(" L")} Z`;

  const innerBottom = py(layout.elevation);
  const innerTop = py(layout.elevation + layout.height);
  const centerY = py(layout.centerY);
  const outerBottom = py(layout.bottomY);
  const clearHalf = (layout.clearWidth / 2) * scale;
  const outerHalf = (layout.outerWidth / 2) * scale;
  const dimX = SKETCH_CENTER_X + outerHalf + 22;
  const sizeFocused = focused === "size";
  const heightFocused = focused === "height";
  const muted = "currentColor";
  const arrowId = (name: string) => `frame-gate-arrow-${name}`;

  const primaryText = value(
    profile === "rectangle" ? layout.height : layout.width
  );
  const primaryActive = profile === "rectangle" ? heightFocused : sizeFocused;

  return (
    <svg
      viewBox={`0 0 ${SKETCH_WIDTH} ${SKETCH_HEIGHT}`}
      width="100%"
      height={156}
      role="img"
      aria-label={t("frameGate.sketchAriaLabel", {
        size: value(layout.width),
        thickness: value(layout.thick),
        elevation: value(layout.elevation),
      })}
      className="text-muted-foreground block"
    >
      <defs>
        <marker
          id={arrowId("accent")}
          viewBox="0 0 8 8"
          refX="4"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L8 4 L0 8 z" fill={SKETCH_ACCENT} />
        </marker>
        <marker
          id={arrowId("muted")}
          viewBox="0 0 8 8"
          refX="4"
          refY="4"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L8 4 L0 8 z" fill="currentColor" />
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
      {/* Feet that hold the frame up. */}
      <path
        d={`M${SKETCH_CENTER_X - 14} ${outerBottom} L${SKETCH_CENTER_X - 24} ${SKETCH_FLOOR} M${SKETCH_CENTER_X + 14} ${outerBottom} L${SKETCH_CENTER_X + 24} ${SKETCH_FLOOR}`}
        stroke={muted}
        strokeOpacity={0.55}
        strokeWidth={1.6}
        fill="none"
      />
      <path
        d={`${contour(layout.outer)} ${contour(layout.inner)}`}
        fill={color}
        fillOpacity={0.22}
        fillRule="evenodd"
        stroke={color}
        strokeWidth={focused === "thick" ? 2.4 : 1.4}
      />

      {/* Clear opening: vertical for hoops and hexagons (flats top and bottom). */}
      <line
        x1={SKETCH_CENTER_X}
        y1={innerTop + 3}
        x2={SKETCH_CENTER_X}
        y2={innerBottom - 3}
        stroke={primaryActive ? SKETCH_ACCENT : muted}
        strokeOpacity={primaryActive ? 1 : 0.8}
        strokeWidth={primaryActive ? 1.6 : 1}
        markerStart={`url(#${arrowId(primaryActive ? "accent" : "muted")})`}
        markerEnd={`url(#${arrowId(primaryActive ? "accent" : "muted")})`}
      />
      <rect
        x={SKETCH_CENTER_X + 6}
        y={centerY - 10}
        width={Math.max(36, primaryText.length * 7 + 10)}
        height={19}
        rx={4}
        fill={primaryActive ? SKETCH_ACCENT : "var(--background)"}
        stroke={primaryActive ? "none" : "currentColor"}
        strokeOpacity={0.35}
      />
      <text
        x={SKETCH_CENTER_X + 6 + Math.max(36, primaryText.length * 7 + 10) / 2}
        y={centerY + 3.5}
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill={primaryActive ? "#ffffff" : "currentColor"}
        fontFamily={MONO}
      >
        {primaryText}
      </text>

      {/* Across the top: rectangle width, or hexagon corner to corner. */}
      {profile !== "hoop" ? (
        <g>
          <line
            x1={SKETCH_CENTER_X - clearHalf}
            y1={14}
            x2={SKETCH_CENTER_X + clearHalf}
            y2={14}
            stroke={
              profile === "rectangle" && sizeFocused ? SKETCH_ACCENT : muted
            }
            strokeOpacity={profile === "rectangle" && sizeFocused ? 1 : 0.7}
            strokeWidth={1}
            markerStart={`url(#${arrowId(profile === "rectangle" && sizeFocused ? "accent" : "muted")})`}
            markerEnd={`url(#${arrowId(profile === "rectangle" && sizeFocused ? "accent" : "muted")})`}
          />
          {[-clearHalf, clearHalf].map((dx) => (
            <line
              key={dx}
              x1={SKETCH_CENTER_X + dx}
              y1={17}
              x2={SKETCH_CENTER_X + dx}
              y2={profile === "hexagon" ? centerY - 4 : innerTop}
              stroke={muted}
              strokeOpacity={0.35}
              strokeDasharray="2 3"
            />
          ))}
          <text
            x={SKETCH_CENTER_X}
            y={9}
            textAnchor="middle"
            fontSize={10}
            fill={
              profile === "rectangle" && sizeFocused
                ? SKETCH_ACCENT
                : "currentColor"
            }
            fontFamily={MONO}
          >
            {profile === "hexagon"
              ? t("frameGate.cornersValue", { size: value(layout.clearWidth) })
              : value(layout.width)}
          </text>
        </g>
      ) : null}

      {/* Floor to the bottom of the opening. */}
      <line
        x1={SKETCH_CENTER_X + 18}
        y1={innerBottom}
        x2={dimX + 8}
        y2={innerBottom}
        stroke={muted}
        strokeOpacity={0.35}
        strokeDasharray="2 3"
      />
      <line
        x1={dimX}
        y1={innerBottom + 2}
        x2={dimX}
        y2={SKETCH_FLOOR - 2}
        stroke={focused === "elevation" ? SKETCH_ACCENT : muted}
        strokeOpacity={focused === "elevation" ? 1 : 0.8}
        strokeWidth={1}
        markerStart={`url(#${arrowId(focused === "elevation" ? "accent" : "muted")})`}
        markerEnd={`url(#${arrowId(focused === "elevation" ? "accent" : "muted")})`}
      />
      <text
        x={dimX + 6}
        y={(innerBottom + SKETCH_FLOOR) / 2 + 3.5}
        fontSize={10}
        fill={focused === "elevation" ? SKETCH_ACCENT : "currentColor"}
        fontFamily={MONO}
      >
        {value(layout.elevation)}
      </text>

      {/* Leader to the frame thickness. */}
      <line
        x1={SKETCH_CENTER_X + outerHalf - 2}
        y1={centerY}
        x2={dimX}
        y2={centerY - 22}
        stroke={focused === "thick" ? SKETCH_ACCENT : muted}
        strokeOpacity={focused === "thick" ? 1 : 0.6}
        strokeWidth={1}
      />
      <text
        x={dimX + 3}
        y={centerY - 19}
        fontSize={10}
        fill={focused === "thick" ? SKETCH_ACCENT : "currentColor"}
        fontFamily={MONO}
      >
        {value(layout.thick)}
      </text>
    </svg>
  );
}
