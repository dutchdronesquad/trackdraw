import { Box, Columns2, Rows2, Square } from "lucide-react";
import { useTranslations } from "use-intl";
import { useId } from "react";
import { cn } from "@/lib/utils";

type ViewMode = "2d" | "3d";

export interface SplitViewOption {
  layout?: "desktop" | "columns" | "rows";
  active: boolean;
  available: boolean;
  onSelect: () => void;
}

type ViewModeSwitchProps = {
  value: ViewMode;
  onValueChange: (value: ViewMode) => void;
  size?: "mobile" | "desktop" | "drawer";
  className?: string;
  splitView?: SplitViewOption;
};

export default function ViewModeSwitch({
  value,
  onValueChange,
  size = "desktop",
  className,
  splitView,
}: ViewModeSwitchProps) {
  const t = useTranslations("editor.viewModeSwitch");
  const spaceHintId = useId();
  const options: Array<{
    value: ViewMode | "split";
    label: string;
    drawerLabel: string;
    Icon: typeof Square;
  }> = [
    {
      value: "2d",
      label: t("canvas2dShort"),
      drawerLabel: t("canvas2dDrawer"),
      Icon: Square,
    },
    {
      value: "3d",
      label: t("preview3dShort"),
      drawerLabel: t("preview3dDrawer"),
      Icon: Box,
    },
  ];
  if (splitView) {
    options.splice(size === "desktop" ? 2 : 1, 0, {
      value: "split",
      label: t(splitView.layout === "rows" ? "stacked" : "sideBySide"),
      drawerLabel: t("sideBySide"),
      Icon: splitView.layout === "rows" ? Rows2 : Columns2,
    });
  }
  const isMobile = size === "mobile";
  const isDrawer = size === "drawer";
  const outerRadiusClassName = isDrawer
    ? "rounded-lg"
    : isMobile
      ? "rounded-md"
      : "rounded-md";
  const innerRadiusClassName = isDrawer
    ? "rounded-md"
    : isMobile
      ? "rounded-sm"
      : "rounded-sm";

  return (
    <div
      role="group"
      aria-label={t("ariaLabel")}
      className={cn(
        "border-border/70 bg-sidebar/90 relative grid grid-cols-2 items-center overflow-hidden border p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur",
        isDrawer
          ? "h-11 w-full text-xs"
          : isMobile
            ? "h-8 w-[6.125rem] text-[11px]"
            : "h-7 w-[6.25rem] text-[11px]",
        splitView &&
          size === "desktop" &&
          "bg-muted/75 border-transparent shadow-none",
        splitView && size === "desktop" && "w-auto grid-cols-[3rem_3rem_auto]",
        splitView &&
          isMobile &&
          "h-9 w-[9.125rem] grid-cols-[1fr_2rem_1fr] rounded-xl",
        splitView && isDrawer && "grid-cols-[1fr_3rem_1fr]",
        outerRadiusClassName,
        className
      )}
    >
      {splitView && size === "desktop" && (
        <span
          aria-hidden="true"
          className={cn(
            "bg-background ring-foreground/10 pointer-events-none absolute inset-y-px left-0 w-12 rounded-md shadow-sm ring-1 ring-inset motion-safe:transition-[translate,width] motion-safe:duration-[250ms] motion-safe:ease-[cubic-bezier(0.2,0.85,0.2,1)]",
            splitView.active
              ? "w-[calc(100%-6rem)] translate-x-24"
              : value === "3d" && "translate-x-12"
          )}
        />
      )}
      {!splitView && (
        <span
          aria-hidden="true"
          className={cn(
            "border-brand-primary/60 bg-brand-primary/38 absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] border shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out",
            innerRadiusClassName,
            value === "3d" && "translate-x-full"
          )}
        />
      )}
      {splitView && !splitView.available && (
        <span id={spaceHintId} hidden>
          {t("splitNeedsSpace")}
        </span>
      )}
      {options.map((option) => {
        const optionValue = option.value;
        const active = splitView?.active
          ? optionValue === "split"
          : value === optionValue;
        const Icon = option.Icon;
        const unavailable = optionValue === "split" && !splitView?.available;
        const unavailableHint = unavailable ? t("splitNeedsSpace") : undefined;

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            aria-disabled={unavailable || undefined}
            aria-describedby={unavailable ? spaceHintId : undefined}
            title={unavailableHint ?? (splitView ? option.label : undefined)}
            aria-label={splitView ? option.label : undefined}
            onClick={() => {
              if (optionValue !== "split") {
                onValueChange(optionValue);
              } else if (splitView?.available) {
                splitView.onSelect();
              }
            }}
            className={cn(
              "focus-visible:ring-ring/30 relative z-10 grid h-full cursor-pointer items-center justify-center gap-0.5 leading-none font-semibold transition-colors outline-none focus-visible:ring-2",
              innerRadiusClassName,
              optionValue === "split" && size !== "desktop"
                ? "flex rounded-md px-0"
                : optionValue === "split"
                  ? "grid-cols-[0.875rem_auto] gap-1 px-2 whitespace-nowrap"
                  : isDrawer
                    ? "grid-cols-[1rem_auto] px-3.5"
                    : "grid-cols-[0.875rem_1.125rem] px-1.5",
              splitView &&
                size === "desktop" &&
                optionValue !== "split" &&
                "w-12",
              splitView &&
                active &&
                size !== "desktop" &&
                "border-brand-primary/60 bg-brand-primary/38 border",
              splitView &&
                size === "desktop" &&
                optionValue === "split" &&
                !active &&
                "max-[1199px]:flex max-[1199px]:w-7 max-[1199px]:px-0",
              unavailable && "cursor-default opacity-50",
              active
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span
              className={cn(
                "flex size-3.5 items-center justify-center",
                splitView &&
                  optionValue !== "split" &&
                  "motion-safe:transition-transform motion-safe:duration-200",
                splitView &&
                  size === "desktop" &&
                  optionValue !== "split" &&
                  !active &&
                  "max-[1199px]:translate-x-[0.625rem]"
              )}
            >
              <Icon
                strokeWidth={2.1}
                className={cn("size-3.5", active ? "opacity-95" : "opacity-65")}
              />
            </span>
            <span
              className={cn(
                "block text-center tabular-nums",
                splitView &&
                  "motion-safe:transition-opacity motion-safe:duration-150",
                optionValue === "split" && size !== "desktop" && "sr-only",
                splitView &&
                  size === "desktop" &&
                  !active &&
                  (optionValue === "split"
                    ? "max-[1199px]:hidden"
                    : "max-[1199px]:opacity-0")
              )}
            >
              {isDrawer && !splitView ? option.drawerLabel : option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
