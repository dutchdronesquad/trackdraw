import type { LucideIcon } from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import { cn } from "@/lib/utils";

export function OverlayToggle({
  icon: Icon,
  label,
  pressed,
  onChange,
  disabled,
  drawer,
  showLabel,
}: {
  icon: LucideIcon;
  label: string;
  pressed: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
  drawer?: boolean;
  showLabel?: boolean;
}) {
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
      className={cn(
        "focus-visible:ring-ring flex cursor-pointer items-center rounded-md text-xs font-medium focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40 motion-safe:transition-colors",
        drawer
          ? "hover:bg-muted min-h-12 w-full gap-3 px-2 text-left text-sm"
          : "text-muted-foreground hover:text-foreground hover:bg-muted aria-pressed:bg-muted aria-pressed:text-foreground size-8 shrink-0 justify-center",
        showLabel && "w-auto max-w-32 gap-1 px-2"
      )}
    >
      <Icon className="size-4 shrink-0" />
      {drawer && label}
      {showLabel && <span className="truncate">{label}</span>}
      {drawer && (
        <span
          aria-hidden
          className={cn(
            "ml-auto flex h-5 w-9 shrink-0 rounded-full p-0.5",
            pressed ? "bg-foreground justify-end" : "bg-border"
          )}
        >
          <span className="bg-background size-4 rounded-full shadow-sm" />
        </span>
      )}
    </button>
  );
  if (drawer || showLabel) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {disabled ? <span>{button}</span> : button}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
