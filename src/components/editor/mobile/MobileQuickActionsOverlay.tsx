import { motion } from "framer-motion";
import {
  ArrowRight,
  PencilLine,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Lock,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Unlock,
} from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const directions = [
  ["left", ArrowLeft, -1, 0],
  ["up", ArrowUp, 0, -1],
  ["down", ArrowDown, 0, 1],
  ["right", ArrowRight, 1, 0],
] as const;

const action =
  "h-11 min-w-0 flex-col gap-0.5 rounded-xl px-1 py-0 text-[11px] text-white/90 hover:bg-white/10 hover:text-white disabled:opacity-35";

export function MobileQuickActionsOverlay({
  className,
  canResumePathEditing = false,
  mobilePrecisionStep,
  mobilePrecisionStepLabel,
  onDeleteSelection,
  onAddWaypoint,
  onResumeSelectedPath,
  onDuplicateSelection,
  onDeleteWaypoint,
  onNudgeSelection,
  onRotateSelection,
  onToggleSelectionLock,
  selectionLocked,
  selectionHasLockedShapes,
  singleSelectedShapeLabel,
  canAddWaypoint = false,
  canDeleteWaypoint = false,
  singleSelectionCanNudge,
  singleSelectionCanRotate,
}: {
  className: string;
  canResumePathEditing?: boolean;
  mobilePrecisionStep: number;
  mobilePrecisionStepLabel: string;
  onDeleteSelection: () => void;
  onAddWaypoint?: () => void;
  onResumeSelectedPath?: () => void;
  onDuplicateSelection: () => void;
  onDeleteWaypoint?: () => void;
  onNudgeSelection: (dx: number, dy: number) => void;
  onRotateSelection: (delta: number) => void;
  onToggleSelectionLock: () => void;
  selectionLocked: boolean;
  selectionHasLockedShapes: boolean;
  singleSelectedShapeLabel: string | null;
  canAddWaypoint?: boolean;
  canDeleteWaypoint?: boolean;
  singleSelectionCanNudge: boolean;
  singleSelectionCanRotate: boolean;
}) {
  const t = useTranslations("editor.mobilePanels.editorPanels.quickActions");
  const locked = selectionLocked || selectionHasLockedShapes;
  const primary = canAddWaypoint
    ? { label: t("actions.addPoint"), icon: Plus, run: onAddWaypoint }
    : canResumePathEditing
      ? {
          label: t("actions.editPath"),
          icon: PencilLine,
          run: onResumeSelectedPath,
        }
      : {
          label: t("actions.duplicate"),
          icon: Copy,
          run: onDuplicateSelection,
        };
  const PrimaryIcon = primary.icon;
  const hint = canAddWaypoint
    ? t("hints.addPoint")
    : canDeleteWaypoint
      ? t("hints.deleteWaypoint")
      : canResumePathEditing
        ? t("hints.resume")
        : (singleSelectedShapeLabel ?? t("hints.selectionFallback"));
  const rotate = singleSelectionCanRotate && !locked;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        className,
        "grid grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))] gap-1"
      )}
      role="group"
      aria-label={t("title")}
    >
      <Button
        variant="ghost"
        className={cn(
          action,
          "bg-white/10",
          !rotate && "col-span-3 flex-row gap-2"
        )}
        disabled={locked || !primary.run}
        onClick={() => primary.run?.()}
      >
        <PrimaryIcon />
        <span className="max-w-full truncate">{primary.label}</span>
      </Button>
      {rotate &&
        ([-15, 15] as const).map((delta) => (
          <Button
            key={delta}
            variant="ghost"
            className={action}
            onClick={() => onRotateSelection(delta)}
          >
            {delta < 0 ? <RotateCcw /> : <RotateCw />}
            {delta < 0 ? "-15°" : "+15°"}
          </Button>
        ))}
      <Button
        variant="ghost"
        className={action}
        onClick={onToggleSelectionLock}
      >
        {selectionLocked ? <Unlock /> : <Lock />}
        <span className="max-w-full truncate">
          {selectionLocked ? t("actions.unlock") : t("actions.lock")}
        </span>
      </Button>
      <Button
        variant="ghost"
        className={cn(
          action,
          "text-rose-300 hover:bg-rose-400/12 hover:text-rose-200"
        )}
        disabled={locked}
        onClick={canDeleteWaypoint ? onDeleteWaypoint : onDeleteSelection}
      >
        <Trash2 />
        <span className="max-w-full truncate">
          {canDeleteWaypoint ? t("actions.deletePoint") : t("actions.delete")}
        </span>
      </Button>
      {singleSelectionCanNudge && !locked && (
        <>
          <div className="flex min-w-0 flex-col justify-center text-center text-[11px]">
            <span className="truncate text-white/65" title={hint}>
              {hint}
            </span>
            <span className="truncate font-medium tabular-nums">
              {mobilePrecisionStepLabel}
            </span>
          </div>
          {directions.map(([dir, Icon, x, y]) => (
            <Button
              key={dir}
              variant="ghost"
              className={cn(action, "bg-white/5")}
              aria-label={t(`adjust.${dir}`)}
              onClick={() =>
                onNudgeSelection(
                  x * mobilePrecisionStep,
                  y * mobilePrecisionStep
                )
              }
            >
              <Icon className="size-5" />
            </Button>
          ))}
        </>
      )}
    </motion.div>
  );
}
