import { useId, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { FPV_LIMITS } from "@/lib/track/fpv-settings";
import {
  formatMeasurement,
  metersToFeet,
  feetToMeters,
} from "@/lib/track/units";
import { useFpvSettings } from "@/store/fpv-settings";

function FpvNumberInput({
  value,
  min,
  max,
  step,
  id,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  id: string;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? Number(value.toFixed(2))}
      className="h-11 w-24 text-right"
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const parsed = Number(text);
        if (
          text.trim() &&
          Number.isFinite(parsed) &&
          parsed >= min &&
          parsed <= max
        )
          onChange(parsed);
      }}
      onBlur={() => {
        if (draft?.trim() && Number.isFinite(Number(draft)))
          onChange(Math.min(max, Math.max(min, Number(draft))));
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

/** Shared controls: the same browser preferences drive preview and WebM export. */
export function FpvSettingsControls() {
  const t = useTranslations("editor.preview3dOverlay");
  const { unitSystem } = useMeasurementUnitSystem();
  const { settings, update, reset } = useFpvSettings();
  const id = useId();
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{t("cameraSettings")}</p>
      {(["speedMps", "fov", "uptilt"] as const).map((key) => {
        const label = t(key);
        const value =
          key === "speedMps"
            ? t("speedValue", {
                speed: formatMeasurement(settings.speedMps, unitSystem, {
                  precision: 1,
                }),
              })
            : `${settings[key]}°`;
        return (
          <div key={key}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <label htmlFor={`${id}-${key}`} className="min-w-0">
                {label}
                <span
                  aria-hidden="true"
                  className="text-muted-foreground mt-1 block font-mono tabular-nums"
                >
                  {value}
                </span>
              </label>
              <FpvNumberInput
                id={`${id}-${key}`}
                value={
                  key === "speedMps" && unitSystem === "imperial"
                    ? metersToFeet(settings[key])
                    : settings[key]
                }
                min={
                  key === "speedMps" && unitSystem === "imperial"
                    ? metersToFeet(FPV_LIMITS[key].min)
                    : FPV_LIMITS[key].min
                }
                max={
                  key === "speedMps" && unitSystem === "imperial"
                    ? metersToFeet(FPV_LIMITS[key].max)
                    : FPV_LIMITS[key].max
                }
                step={
                  key === "speedMps" && unitSystem === "imperial"
                    ? 0.1
                    : FPV_LIMITS[key].step
                }
                onChange={(next) =>
                  update({
                    [key]:
                      key === "speedMps" && unitSystem === "imperial"
                        ? feetToMeters(next)
                        : next,
                  })
                }
              />
            </div>
          </div>
        );
      })}
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={settings.bankingEnabled}
          onClick={() => update({ bankingEnabled: !settings.bankingEnabled })}
        >
          {t("banking")} · {settings.bankingEnabled ? t("on") : t("off")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={reset}>
          {t("resetCamera")}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        {t("cameraSettingsHint")}
      </p>
    </div>
  );
}
