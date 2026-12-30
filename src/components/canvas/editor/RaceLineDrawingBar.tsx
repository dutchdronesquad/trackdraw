import { RotateCw, Undo2, X } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";

interface Props {
  count: number;
  length: string;
  closed: boolean;
  compact: boolean;
  mobile?: boolean;
  onUndo: () => void;
  onClose: () => void;
  onDone: () => void;
  onCancel: () => void;
}

export function RaceLineDrawingBar({
  count,
  length,
  closed,
  compact,
  mobile,
  onUndo,
  onClose,
  onDone,
  onCancel,
}: Props) {
  const t = useTranslations("editor.drawingBar");
  const action =
    "size-11 shrink-0 rounded-lg bg-white/5 text-white hover:bg-white/15 hover:text-white";
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="relative flex touch-none items-center gap-1 rounded-2xl border border-white/10 bg-slate-950/90 p-1.5 text-sm text-white shadow-lg backdrop-blur"
    >
      {mobile && count === 0 && (
        <span className="pointer-events-none absolute inset-x-0 bottom-full mb-2 justify-self-center rounded-full bg-slate-950/90 px-3 py-1.5 text-center text-xs">
          {t("aim")}
        </span>
      )}
      <Button
        className={action}
        variant="ghost"
        size="icon"
        title={t("undo")}
        aria-label={t("undo")}
        disabled={!count}
        onClick={onUndo}
      >
        <Undo2 />
      </Button>
      <div
        className={
          compact
            ? "flex min-w-0 flex-1 flex-col px-2 text-xs tabular-nums"
            : "flex items-center gap-3 px-3 text-xs tabular-nums"
        }
      >
        <span className="font-semibold">{t("points", { count })}</span>
        <span className="text-white/75">{length}</span>
      </div>
      <Button
        className={
          compact
            ? action
            : "h-11 rounded-lg text-white hover:bg-white/15 hover:text-white"
        }
        variant="ghost"
        title={t("close")}
        aria-label={t("close")}
        disabled={count < 3 || closed}
        onClick={onClose}
      >
        <RotateCw />
        {!compact && t("close")}
      </Button>
      <Button
        className="h-11 rounded-lg bg-white px-3 font-semibold text-slate-950 hover:bg-slate-100"
        disabled={count < 2}
        onClick={onDone}
      >
        {t("done")}
      </Button>
      <Button
        className={action}
        variant="ghost"
        size="icon"
        title={t("cancel")}
        aria-label={t("cancel")}
        onClick={onCancel}
      >
        <X />
      </Button>
    </div>
  );
}
