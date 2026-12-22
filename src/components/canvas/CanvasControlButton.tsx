import type { ReactNode } from "react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import { Kbd } from "@/components/ui/kbd";
import { canvasControlButton } from "./control-styles";
export function CanvasControlButton({
  disabled,
  icon,
  label,
  shortcut,
  onClick,
}: {
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={canvasControlButton}
          aria-label={label}
          aria-keyshortcuts={
            shortcut === "." ? "Period" : (shortcut ?? undefined)
          }
          disabled={disabled}
          onClick={onClick}
        >
          {icon}
        </button>
      </TooltipTrigger>
      <TooltipContent side="left" className="flex items-center gap-2">
        {label}
        {shortcut ? (
          <Kbd className="bg-white/12 font-mono text-[10.5px] text-neutral-50/75">
            {shortcut}
          </Kbd>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}
