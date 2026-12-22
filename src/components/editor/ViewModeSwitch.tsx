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
  phone: boolean;
  splitView?: SplitViewOption;
};

export default function ViewModeSwitch({
  value,
  onValueChange,
  phone,
  splitView,
}: ViewModeSwitchProps) {
  const t = useTranslations("editor.viewModeSwitch");
  const spaceHintId = useId();
  const options: Array<{
    value: ViewMode | "split";
    label: string;
    Icon: typeof Square;
  }> = [
    {
      value: "2d",
      label: t("canvas2dShort"),
      Icon: Square,
    },
    {
      value: "3d",
      label: t("preview3dShort"),
      Icon: Box,
    },
  ];
  if (splitView) {
    options.push({
      value: "split",
      label: t(splitView.layout === "rows" ? "stacked" : "sideBySide"),
      Icon: splitView.layout === "rows" ? Rows2 : Columns2,
    });
  }
  return (
    <div
      role="group"
      aria-label={t("ariaLabel")}
      className="flex shrink-0 gap-0.5"
    >
      {splitView && !splitView.available && (
        <span id={spaceHintId} hidden>
          {t("splitNeedsSpace")}
        </span>
      )}
      {options.map(({ value: mode, label, Icon }, i) => {
        const active = splitView?.active ? mode === "split" : value === mode;
        const disabled = mode === "split" && !splitView?.available;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={active}
            aria-label={label}
            aria-keyshortcuts={String(i + 1)}
            aria-disabled={disabled || undefined}
            aria-describedby={disabled ? spaceHintId : undefined}
            title={disabled ? t("splitNeedsSpace") : label}
            onClick={() => {
              if (mode !== "split") onValueChange(mode);
              else if (splitView?.available) splitView.onSelect();
            }}
            className={cn(
              "text-muted-foreground hover:text-foreground hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:ring-ring flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-xs font-semibold focus-visible:ring-2 motion-safe:transition-colors",
              disabled && "cursor-default opacity-45",
              phone && "size-9"
            )}
          >
            <Icon className="size-4" />
            {!phone && (
              <span
                className={cn(
                  "max-w-20 truncate",
                  !active && "max-[1199px]:hidden"
                )}
              >
                {mode === "split" ? t("split") : label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
