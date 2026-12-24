import { Mouse, Scan, Info } from "lucide-react";
import { useTranslations } from "use-intl";
import {
  TooltipProvider,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/AppTooltip";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { CanvasControlButton } from "./CanvasControlButton";
import { canvasControlButton, canvasControlGroup } from "./control-styles";

export function PlanControls({
  onFit,
  viewer,
  belowBar,
}: {
  onFit: () => void;
  viewer?: { fieldLabel: string; gridLabel: string };
  belowBar?: boolean;
}) {
  const t = useTranslations("editor.canvasOverlay");
  const Icon = viewer ? Info : Mouse;
  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          canvasControlGroup,
          "right-3 z-20 hidden cursor-default flex-col gap-0.5 lg:flex",
          belowBar ? "top-20" : "top-8"
        )}
      >
        <CanvasControlButton
          label={t("fitToWindow")}
          shortcut={viewer ? undefined : "0"}
          icon={<Scan className="size-4" />}
          onClick={onFit}
        />
        <Popover>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger
                className={canvasControlButton}
                aria-label={t("controls")}
              >
                <Icon className="size-4" />
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="left">{t("controls")}</TooltipContent>
          </Tooltip>
          <PopoverContent
            side="left"
            align="start"
            collisionPadding={12}
            sideOffset={8}
            aria-label={t("controls")}
            className="bg-card text-card-foreground w-fit max-w-64 rounded-xl p-3 text-xs shadow-lg motion-reduce:animate-none!"
          >
            <p className="mb-2 font-semibold">{t("controls")}</p>
            {viewer ? (
              <>
                <p>
                  {viewer.fieldLabel} · {t("grid", { grid: viewer.gridLabel })}
                </p>
                <p className="text-muted-foreground mt-1">
                  {t("viewerPanZoom")}
                </p>
              </>
            ) : (
              <dl className="grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-2">
                <dt className="capitalize">{t("pan")}</dt>
                <dd className="text-right">
                  <Kbd>{t("midClick")}</Kbd>
                </dd>
                <dt className="capitalize">{t("menu")}</dt>
                <dd className="text-right">
                  <Kbd>{t("rightClick")}</Kbd>
                </dd>
                <dt>{t("bypass")}</dt>
                <dd className="text-right">
                  <Kbd>Alt</Kbd>
                </dd>
              </dl>
            )}
          </PopoverContent>
        </Popover>
      </div>
    </TooltipProvider>
  );
}
