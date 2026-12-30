import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useObstacleMove, type MoveGripBlocker } from "@/store/obstacle-move";

type Props = {
  split: boolean;
  onOpenFull3D?: () => void;
  onOpenInspector?: () => void;
  onOpenSplit?: () => void;
};

/** Phones have no status bar, so say here how to move without the grip. */
export function MoveFallback(props: Props) {
  const blocker = useObstacleMove((state) => state.blocker);
  return blocker ? <MoveFallbackBar {...props} blocker={blocker} /> : null;
}

function MoveFallbackBar({
  blocker,
  split,
  onOpenFull3D,
  onOpenInspector,
  onOpenSplit,
}: Props & { blocker: MoveGripBlocker }) {
  const t = useTranslations("editor.moveHandle");
  const action = (label: string, onClick?: () => void) =>
    onClick && (
      <Button
        variant="ghost"
        className="text-foreground h-11 px-3 text-[13px]"
        onClick={onClick}
      >
        {label}
      </Button>
    );
  return (
    <div
      role="status"
      className={cn(
        "border-border bg-background text-muted-foreground absolute z-10 flex items-center rounded-xl border pl-3 text-[13px] whitespace-nowrap shadow-lg",
        split
          ? "top-3 left-3"
          : "bottom-[calc(9.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2"
      )}
    >
      <span className="pr-1">
        {t(
          split
            ? "useSplit"
            : blocker === "small"
              ? "zoomToMove"
              : "orbitToMove"
        )}
      </span>
      {split ? (
        action(t("full3d"), onOpenFull3D)
      ) : (
        <>
          {action(t("splitView"), onOpenSplit)}
          {action(t("inspect"), onOpenInspector)}
        </>
      )}
    </div>
  );
}
