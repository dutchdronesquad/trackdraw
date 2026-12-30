import { useTranslations } from "use-intl";
import { Repeat2, X } from "lucide-react";
import { CatalogTileIcon, getCatalogEntryIconId } from "./catalog-icons";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import type { Translate } from "@/lib/editor/tool-registry";
import { useUiActions } from "@/store/actions";
import { useEditor } from "@/store/editor";
import { iconForTool } from "./tool-icons";
import {
  useArmedCatalogEntryId,
  useRecentPlacements,
} from "./useRecentPlacements";

const dock =
  "absolute bottom-[calc(5rem+env(safe-area-inset-bottom))] inset-x-3 z-20 mx-auto flex max-w-sm items-center gap-1 rounded-[1.35rem] border border-white/10 bg-slate-950/90 p-1.5 text-white shadow-lg backdrop-blur lg:hidden";

/** Shows the armed catalog item above the canvas and how to stop placing it. */
export function ElementPlacementControl({
  showRecent,
  onDismiss,
  repeat,
  onToggleRepeat,
}: {
  showRecent?: boolean;
  onDismiss?: () => void;
  repeat?: boolean;
  onToggleRepeat?: () => void;
}) {
  const t = useTranslations("editor.catalog");
  const shapes = useTranslations("shapes") as unknown as Translate;
  const tool = useEditor((state) => state.ui.activeTool);
  const armedId = useArmedCatalogEntryId();
  const { setActiveTool } = useUiActions();
  if (!armedId)
    return showRecent ? <RecentPlacements onDismiss={onDismiss} /> : null;
  const item = getCatalogBrowserEntries(shapes).find(
    ({ entry }) => entry.id === armedId
  );
  if (!item) return null;
  const cancel = () => setActiveTool("select");
  return (
    <>
      {/* Desktop: a compact pill with the Esc hint. */}
      <div className="pointer-events-none absolute inset-x-2 bottom-3 z-20 hidden justify-center lg:flex">
        <div className="bg-popover border-border pointer-events-auto flex max-w-full items-center gap-2.5 rounded-[14px] border py-1.5 pr-2 pl-1.5 text-[13px] shadow-[0_12px_28px_-10px_rgb(0_0_0/0.3)]">
          <span className="bg-brand-primary/14 text-brand-primary grid size-7 shrink-0 place-items-center rounded-[9px]">
            {iconForTool(tool, "size-3.75")}
          </span>
          <span role="status" className="min-w-0 truncate">
            {t("armed", { name: item.shortName })}
          </span>
          <button
            type="button"
            aria-label={t("cancel")}
            onClick={cancel}
            className="cursor-pointer rounded-md"
          >
            <Kbd className="font-mono text-[10.5px]">{t("escapeKey")}</Kbd>
          </button>
        </div>
      </div>
      <div className={dock}>
        <span className="min-w-0 flex-1 pl-2 text-left">
          <strong className="line-clamp-2 text-xs font-semibold">
            {item.shortName}
          </strong>
          <span className="block text-[11px] leading-tight text-white/70">
            {repeat ? t("repeating") : t("armedTouch")}
          </span>
        </span>
        {onToggleRepeat && (
          <Button
            className="h-11 rounded-2xl bg-white/10 px-2.5 text-xs hover:bg-white/15 hover:text-white aria-pressed:bg-sky-200 aria-pressed:text-slate-950"
            variant="ghost"
            aria-pressed={repeat}
            onClick={onToggleRepeat}
          >
            <Repeat2 />
            {t("repeat")}
          </Button>
        )}
        <Button
          className="h-11 rounded-2xl bg-white px-3 text-xs text-slate-950 hover:bg-slate-100"
          onClick={cancel}
        >
          {t("done")}
        </Button>
      </div>
    </>
  );
}

function RecentPlacements({ onDismiss }: { onDismiss?: () => void }) {
  const t = useTranslations("editor.catalog");
  const recent = useRecentPlacements().slice(0, 3);
  const { setActivePlacementElementId, setActiveTool } = useUiActions();
  if (!recent.length) return null;
  return (
    <div role="group" aria-label={t("recent")} className={dock}>
      {recent.map((item, index) => {
        // Keep the model size visible even when the translated name is clipped.
        const size = item.shortName.match(/\d+\s*[x×]\s*\d+$/i)?.[0];
        const name = size
          ? item.shortName.slice(0, -size.length).trimEnd()
          : item.shortName;
        const label = [item.name, item.dimensionsLabel]
          .filter(Boolean)
          .join(", ");
        return (
          <Button
            key={item.entry.id}
            variant="ghost"
            title={label}
            aria-label={index === 0 ? t("again") + ": " + label : label}
            className="h-11 min-w-0 flex-1 flex-col gap-0.5 rounded-2xl px-1 py-0 text-xs first:bg-white/10 hover:bg-white/15 hover:text-white"
            onClick={() => {
              setActivePlacementElementId(item.toolId, item.entry.id);
              setActiveTool(item.toolId);
            }}
          >
            <span className="flex max-w-full items-center gap-1">
              <CatalogTileIcon icon={getCatalogEntryIconId(item)} />
              <span className="truncate text-[11px] text-white/80">
                {index === 0
                  ? t("again")
                  : size
                    ? item.collection
                    : item.dimensionsLabel || item.collection}
              </span>
            </span>
            <span className="flex max-w-full gap-1">
              <span className="truncate">{name}</span>
              {size && <span className="shrink-0">{size}</span>}
            </span>
          </Button>
        );
      })}
      <Button
        size="icon"
        variant="ghost"
        aria-label={t("dismissAgain")}
        className="size-11 shrink-0 rounded-2xl hover:bg-white/10 hover:text-white"
        onClick={onDismiss}
      >
        <X />
      </Button>
    </div>
  );
}
