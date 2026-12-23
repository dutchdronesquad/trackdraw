import { useTranslations } from "use-intl";
import { Kbd } from "@/components/ui/kbd";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import type { Translate } from "@/lib/editor/tool-registry";
import { useUiActions } from "@/store/actions";
import { useEditor } from "@/store/editor";
import { iconForTool } from "./tool-icons";
import { useArmedCatalogEntryId } from "./useRecentPlacements";

/** Shows the armed catalog item above the canvas and how to stop placing it. */
export function ElementPlacementControl() {
  const t = useTranslations("editor.catalog");
  const shapes = useTranslations("shapes") as unknown as Translate;
  const tool = useEditor((state) => state.ui.activeTool);
  const armedId = useArmedCatalogEntryId();
  const { setActiveTool } = useUiActions();
  const item = armedId
    ? getCatalogBrowserEntries(shapes).find(({ entry }) => entry.id === armedId)
    : undefined;
  if (!item) return null;
  const cancel = () => setActiveTool("select");
  return (
    <>
      {/* Desktop: a compact pill with the Esc hint. */}
      <div className="pointer-events-none absolute inset-x-2 bottom-3 z-20 hidden justify-center lg:flex">
        <div className="bg-popover border-border pointer-events-auto flex max-w-full items-center gap-2.5 rounded-[14px] border py-1.5 pr-2 pl-1.5 text-[13px] shadow-[0_12px_28px_-10px_rgb(0_0_0/0.3)]">
          <span className="bg-brand-primary/14 text-brand-primary-text grid size-7 shrink-0 place-items-center rounded-[9px]">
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
      {/* Touch: a chip above the bottom bar with a Done action. */}
      <div className="bg-popover border-border absolute inset-x-3 bottom-23 z-20 flex items-center gap-2.5 rounded-[18px] border p-2 shadow-[0_14px_30px_-12px_rgb(0_0_0/0.35)] lg:hidden">
        <span className="bg-brand-primary/14 text-brand-primary-text grid size-9 shrink-0 place-items-center rounded-xl">
          {iconForTool(tool, "size-5")}
        </span>
        <span className="min-w-0 flex-1 text-left">
          <strong className="block truncate text-sm font-semibold">
            {item.shortName}
          </strong>
          <span className="text-muted-foreground mt-px block truncate text-xs">
            {t("armedTouch")}
          </span>
        </span>
        <button
          type="button"
          onClick={cancel}
          className="border-border bg-background text-foreground h-9 shrink-0 cursor-pointer rounded-[11px] border px-3.5 text-[13px] font-semibold"
        >
          {t("done")}
        </button>
      </div>
    </>
  );
}
