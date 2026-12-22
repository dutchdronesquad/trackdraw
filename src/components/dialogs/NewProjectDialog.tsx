import { locations, type LocationId } from "@/lib/track/locations";
import { gymField } from "@/lib/planning/starter-layouts";
import { AlertTriangle, Plus, Route, X } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "use-intl";
import { MobileDrawer } from "@/components/MobileDrawer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DrawerDescription } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMeasurementUnitSystem } from "@/hooks/useMeasurementUnitSystem";
import { useTheme } from "@/hooks/useTheme";
import {
  formatCompactFieldSize,
  formatMeasurementInputValue,
  parseMeasurementInput,
} from "@/lib/track/units";
import { cn } from "@/lib/utils";
import styles from "@/components/editor/StudioWelcomeDialog.module.css";

export interface NewProjectOptions {
  location?: LocationId;
  starter?: "tiny-whoop-gym";
  title: string;
  width: number;
  height: number;
}

interface NewProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateProject: (options: NewProjectOptions) => void;
  onBackupProject?: () => void;
  hasContent: boolean;
}

const FIELD_PRESETS = [
  { id: "indoor", width: 40, height: 20 },
  { id: "outdoor", width: 60, height: 40 },
] as const;

type FieldChoice =
  (typeof FIELD_PRESETS)[number]["id"] | "custom" | LocationId | "gym";

const MIN_FIELD_METERS = 5;
const MAX_FIELD_METERS = 500;
// The largest preset fills the preview box; smaller fields keep their scale.
const PREVIEW_METERS_PER_PX = 60 / 64;

function clampField(meters: number) {
  return Math.min(MAX_FIELD_METERS, Math.max(MIN_FIELD_METERS, meters));
}

function FieldPreview({ width, height }: { width: number; height: number }) {
  return (
    <span
      aria-hidden="true"
      className="border-foreground/75 block rounded-[3px] border-[1.5px] bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] bg-size-[8px_8px]"
      style={{
        width: width / PREVIEW_METERS_PER_PX,
        height: height / PREVIEW_METERS_PER_PX,
      }}
    />
  );
}

function FieldOption({
  selected,
  label,
  detail,
  preview,
  onSelect,
}: {
  selected: boolean;
  label: string;
  detail: string;
  preview: React.ReactNode;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "bg-card text-foreground focus-visible:ring-ring/40 flex cursor-pointer flex-col gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
        selected
          ? "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]"
          : "border-border hover:bg-muted/40"
      )}
    >
      <span className="flex h-[52px] items-center justify-center">
        {preview}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[13.5px] font-semibold">{label}</span>
        <span className="text-muted-foreground text-[12.5px]">{detail}</span>
      </span>
    </button>
  );
}

function SizeInput({
  label,
  valueMeters,
  onChange,
}: {
  label: string;
  valueMeters: number;
  onChange: (meters: number) => void;
}) {
  const { unitSystem } = useMeasurementUnitSystem();
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();

  const commit = () => {
    if (draft === null) return;
    const parsed = parseMeasurementInput(draft, unitSystem);
    if (parsed !== null) onChange(clampField(parsed));
    setDraft(null);
  };

  return (
    <label htmlFor={id} className="flex flex-1 flex-col gap-1.5">
      <span className="text-foreground text-[13px] font-medium">{label}</span>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={draft ?? formatMeasurementInputValue(valueMeters, unitSystem)}
        onFocus={(event) => setDraft(event.currentTarget.value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        className="h-10 rounded-[10px] font-mono text-sm shadow-none"
      />
    </label>
  );
}

export default function NewProjectDialog({
  open,
  onOpenChange,
  onCreateProject,
  onBackupProject,
  hasContent,
}: NewProjectDialogProps) {
  const t = useTranslations("dialogs.newProject");
  const isMobile = useIsMobile();
  const theme = useTheme();
  const { unitSystem } = useMeasurementUnitSystem();
  const nameRef = useRef<HTMLInputElement>(null);
  const nameId = useId();
  const [title, setTitle] = useState("");
  const [choice, setChoice] = useState<FieldChoice>("outdoor");
  const fieldUnit = unitSystem === "imperial" ? "ft" : "m";
  const [customSize, setCustomSize] = useState({ width: 30, height: 20 });

  const venue = locations.find((l) => l.id === choice);
  const size =
    venue?.floor ??
    (choice === "gym"
      ? gymField
      : choice === "custom"
        ? customSize
        : FIELD_PRESETS.find((preset) => preset.id === choice)!);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreateProject({
      title: title.trim() || (venue?.name ?? ""),
      ...(venue && { location: venue.id }),
      ...(choice === "gym" ? { starter: "tiny-whoop-gym" as const } : {}),
      width: size.width,
      height: size.height,
    });
  };

  const heading = isMobile ? (
    <h2 className="text-foreground text-[21px] leading-tight font-semibold tracking-[-0.015em]">
      {t("title")}
    </h2>
  ) : (
    <DialogTitle className="text-foreground text-[22px] leading-tight font-semibold tracking-[-0.015em]">
      {t("title")}
    </DialogTitle>
  );
  const lead = isMobile ? (
    <DrawerDescription className="text-muted-foreground mt-1.5 text-[14px] leading-normal">
      {t("subtitle")}
    </DrawerDescription>
  ) : (
    <DialogDescription className="mt-2 text-[14.5px] leading-[1.55]">
      {t("subtitle")}
    </DialogDescription>
  );

  const replaceNotice = hasContent ? (
    <p className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px]">
      <AlertTriangle
        aria-hidden="true"
        className="size-3.5 shrink-0 text-amber-600"
      />
      {t("replacesCurrent")}
      {onBackupProject ? (
        <button
          type="button"
          onClick={onBackupProject}
          className="text-foreground cursor-pointer font-medium underline underline-offset-[3px]"
        >
          {t("backUp")}
        </button>
      ) : null}
    </p>
  ) : null;

  const form = (
    <form
      onSubmit={submit}
      className={isMobile ? "px-5 pt-0.5 pb-6" : "px-8 pt-1 pb-7"}
    >
      {heading}
      {lead}

      <div
        className={cn(
          "flex flex-col",
          isMobile ? "my-[18px] gap-4" : "mt-[22px] mb-[26px] gap-[18px]"
        )}
      >
        <label htmlFor={nameId} className="flex flex-col gap-1.5">
          <span className="text-foreground text-[13px] font-medium">
            {t("nameLabel")}
          </span>
          <Input
            ref={nameRef}
            id={nameId}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t("namePlaceholder")}
            maxLength={120}
            className={cn(
              "rounded-[10px] text-sm shadow-none",
              isMobile ? "h-[46px]" : "h-[42px]"
            )}
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-foreground mb-2 text-[13px] font-medium">
            {t("fieldLabel")}
          </legend>
          <div
            className={cn("grid grid-cols-3", isMobile ? "gap-2.5" : "gap-3")}
          >
            {FIELD_PRESETS.map((preset) => (
              <FieldOption
                key={preset.id}
                selected={choice === preset.id}
                label={t(`fields.${preset.id}`)}
                detail={formatCompactFieldSize(
                  preset.width,
                  preset.height,
                  unitSystem
                )}
                preview={
                  <FieldPreview width={preset.width} height={preset.height} />
                }
                onSelect={() => setChoice(preset.id)}
              />
            ))}
            <FieldOption
              selected={choice === "custom"}
              label={t("fields.custom")}
              detail={
                choice === "custom"
                  ? formatCompactFieldSize(
                      customSize.width,
                      customSize.height,
                      unitSystem
                    )
                  : t("fields.customHint")
              }
              preview={
                <span className="border-muted-foreground text-muted-foreground flex h-9 w-[52px] items-center justify-center rounded-[3px] border-[1.5px] border-dashed">
                  <Plus aria-hidden="true" className="size-3.5" />
                </span>
              }
              onSelect={() => setChoice("custom")}
            />
          </div>
          {locations.map((location) => (
            <button
              key={location.id}
              type="button"
              aria-pressed={choice === location.id}
              onClick={() => setChoice(location.id)}
              className="bg-card hover:bg-muted/40 aria-pressed:border-foreground flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
            >
              <span
                aria-hidden="true"
                className="h-6 w-11 shrink-0 rounded-full border-4 border-double border-current"
              />
              <span className="flex flex-col text-[13px] font-semibold">
                {location.name}
                <span className="text-muted-foreground text-xs font-normal">
                  {formatCompactFieldSize(
                    location.floor.width,
                    location.floor.height,
                    unitSystem
                  )}{" "}
                  {location.lapLength && <>· {t("fields.lap")}</>}
                </span>
              </span>
            </button>
          ))}
          {choice === "custom" ? (
            <div className="mt-1 flex gap-3">
              <SizeInput
                label={t("widthLabel", { unit: fieldUnit })}
                valueMeters={customSize.width}
                onChange={(width) =>
                  setCustomSize((current) => ({ ...current, width }))
                }
              />
              <SizeInput
                label={t("lengthLabel", { unit: fieldUnit })}
                valueMeters={customSize.height}
                onChange={(height) =>
                  setCustomSize((current) => ({ ...current, height }))
                }
              />
            </div>
          ) : null}
          <Button
            type="button"
            variant="outline"
            aria-pressed={choice === "gym"}
            className="aria-pressed:border-foreground h-auto w-full justify-start gap-3 rounded-xl px-3.5 py-3 text-left whitespace-normal aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
            onClick={() => setChoice("gym")}
          >
            <Route className="size-5 shrink-0" />
            <span className="flex flex-col gap-0.5">
              <span>{t("gymTitle")}</span>
              <span className="text-muted-foreground text-xs font-normal">
                {t("gymHint", {
                  size: formatCompactFieldSize(
                    gymField.width,
                    gymField.height,
                    unitSystem
                  ),
                })}
              </span>
            </span>
          </Button>
        </fieldset>
      </div>

      <div
        className={cn(
          "flex gap-3",
          isMobile
            ? "flex-col"
            : "flex-wrap items-center justify-between gap-y-3"
        )}
      >
        <div className={cn("flex gap-2.5", isMobile && "flex-col")}>
          <Button
            type="submit"
            className={cn(
              "bg-foreground text-background hover:bg-foreground/90 rounded-[11px] px-5 font-semibold shadow-none",
              isMobile ? "h-12 text-[15px]" : "h-[42px]"
            )}
          >
            {t("create")}
          </Button>
          {isMobile ? null : (
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-[42px] rounded-[11px] bg-transparent px-5 shadow-none"
            >
              {t("cancel")}
            </Button>
          )}
        </div>
        {replaceNotice ? (
          <div className={cn(isMobile && "flex justify-center")}>
            {replaceNotice}
          </div>
        ) : null}
      </div>
    </form>
  );

  const hero = (
    <div className={styles.hero} aria-hidden="true">
      <img
        src={`/assets/welcome/course-${theme}${isMobile ? "-mobile" : ""}.webp`}
        alt=""
        width={isMobile ? 780 : 1120}
        height={isMobile ? 602 : 518}
        decoding="async"
        className="absolute inset-0 size-full object-cover"
      />
      <div className={styles.fade} />
    </div>
  );

  if (isMobile) {
    return (
      <MobileDrawer
        open={open}
        onOpenChange={onOpenChange}
        title={t("title")}
        headerless
        bodyClassName="p-0"
        contentClassName={cn("max-h-[96dvh]", styles.sheet)}
      >
        {hero}
        {form}
      </MobileDrawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          nameRef.current?.focus();
        }}
        className="bg-card max-h-[94dvh] w-[calc(100%-2.5rem)] max-w-[600px] gap-0 overflow-y-auto rounded-[22px] p-0 sm:rounded-[22px] [&>button:last-child]:hidden"
      >
        <div className="relative">
          {hero}
          <Button
            variant="ghost"
            size="icon"
            className={styles.close}
            onClick={() => onOpenChange(false)}
            aria-label={t("closeAriaLabel")}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {form}
      </DialogContent>
    </Dialog>
  );
}
