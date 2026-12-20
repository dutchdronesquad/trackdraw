import { Check, RotateCw, Undo2, X } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
interface Props {
  count: number;
  closing: boolean;
  compact: boolean;
  onUndo: () => void;
  onClose: () => void;
  onDone: () => void;
  onCancel: () => void;
}
export function RaceLineDrawingBar({
  count,
  closing,
  compact,
  onUndo,
  onClose,
  onDone,
  onCancel,
}: Props) {
  const t = useTranslations("editor.drawingBar");
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="bg-popover text-popover-foreground flex items-center gap-1 rounded-xl border p-1 shadow-lg"
    >
      <Button
        className="h-11 shrink-0 px-3"
        variant="ghost"
        title={t("undo")}
        aria-label={t("undo")}
        disabled={!count}
        onClick={onUndo}
      >
        <Undo2 />
        {!compact && t("undo")}
      </Button>
      <Button
        className="h-11 flex-1 px-2"
        variant={closing ? "ghost" : "default"}
        disabled={count < 2}
        onClick={onDone}
      >
        <Check />
        {t("finish")}
      </Button>
      <Button
        className="h-11 flex-1 px-2"
        variant={closing ? "default" : "ghost"}
        disabled={count < 3}
        onClick={onClose}
      >
        <RotateCw />
        {t("close")}
      </Button>
      <Button
        className="size-11 shrink-0"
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
