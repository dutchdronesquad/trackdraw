import {
  Copy,
  Group,
  Lock,
  SlidersHorizontal,
  Trash2,
  Ungroup,
  Unlock,
} from "lucide-react";
import { useTranslations } from "use-intl";
import { Input } from "@/components/ui/input";
import {
  getShapeGroupId,
  getShapeGroupName,
  selectionHasGroupedShapes,
} from "@/lib/track/shape-groups";
import type { Shape } from "@/lib/types";
import { useEditor } from "@/store/editor";
import { useMobileDock } from "@/store/mobile-dock";
import {
  DockAction,
  DockBar,
  DockDetails,
  DockHeader,
  DockPill,
  DockTitle,
} from "./parts";
import type { DockControls } from "./types";

export function MultiPanel({
  selected,
  controls,
}: {
  selected: Shape[];
  controls: DockControls;
}) {
  const t = useTranslations("editor.mobileDock");
  const { expanded, setExpanded } = useMobileDock();
  const count = selected.length;
  const grouped = selectionHasGroupedShapes(selected);
  const oneGroup =
    grouped &&
    new Set(selected.map((shape) => getShapeGroupId(shape))).size === 1;
  const locked = count > 0 && selected.every((shape) => shape.locked);
  const anyLocked = selected.some((shape) => shape.locked);
  return (
    <>
      <DockHeader
        expanded={expanded}
        onExpandedChange={count > 1 ? setExpanded : undefined}
      >
        <DockTitle
          title={t("multi.title", { count })}
          detail={t("multi.hint")}
        />
      </DockHeader>
      {expanded && count > 1 && (
        <DockDetails>
          <div className="dock-side:px-3 space-y-2 px-4 py-3">
            {oneGroup && (
              <Input
                aria-label={t("multi.groupName")}
                placeholder={t("multi.groupName")}
                value={getShapeGroupName(selected[0]) ?? ""}
                onChange={(event) =>
                  useEditor.getState().setGroupName(
                    selected.map((shape) => shape.id),
                    event.target.value
                  )
                }
                className="h-11 text-base"
              />
            )}
            <DockPill className="w-full" onClick={controls.openInspector}>
              <SlidersHorizontal aria-hidden />
              {t("allSettings")}
            </DockPill>
          </div>
        </DockDetails>
      )}
      <DockBar
        canUndo={controls.canUndo}
        undo={controls.undo}
        done={{ onClick: controls.exitMultiSelect }}
      >
        <DockAction
          icon={Copy}
          label={t("copy")}
          disabled={!count || anyLocked}
          onClick={controls.duplicate}
        />
        <DockAction
          icon={grouped ? Ungroup : Group}
          label={t(grouped ? "multi.ungroup" : "multi.group")}
          disabled={count < 2 && !grouped}
          onClick={grouped ? controls.ungroup : controls.group}
        />
        <DockAction
          icon={locked ? Unlock : Lock}
          label={t(locked ? "unlock" : "lock")}
          disabled={!count}
          onClick={controls.toggleLock}
        />
        <DockAction
          icon={Trash2}
          label={t("delete")}
          tone="danger"
          disabled={!count || anyLocked}
          onClick={controls.remove}
        />
      </DockBar>
    </>
  );
}
