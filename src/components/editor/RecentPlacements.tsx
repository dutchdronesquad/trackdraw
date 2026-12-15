import { useTranslations } from "use-intl";
import { iconForTool } from "./tool-icons";
import { usePlacementHistory } from "@/store/placement-history";
import { useEditor } from "@/store/editor";
import { getCatalogBrowserEntries } from "@/lib/editor/placement-catalog";
import type { EditorTool, Translate } from "@/lib/editor/tool-registry";
import type { TrackElementCatalogId } from "@/lib/track/elements/catalog";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/AppTooltip";

export function RecentPlacements({
  collapsed = false,
  onSelect,
}: {
  collapsed?: boolean;
  onSelect: (tool: EditorTool, id: TrackElementCatalogId) => void;
}) {
  const t = useTranslations("editor.catalog");
  const shapes = useTranslations("shapes") as unknown as Translate;
  const recent = usePlacementHistory((state) => state.recent);
  const activeTool = useEditor((state) => state.ui.activeTool);
  const activeEntries = useEditor((state) => state.ui.activePlacementElementId);
  const entries = getCatalogBrowserEntries(shapes);
  return (
    <section aria-label={t("recent")} className="space-y-1">
      {!collapsed && (
        <p className="text-muted-foreground px-2 py-2 text-[11px] font-medium tracking-widest uppercase">
          {t("recent")}
        </p>
      )}
      {!recent.length && !collapsed && (
        <p className="text-muted-foreground px-2 text-xs leading-relaxed">
          {t("recentEmpty")}
        </p>
      )}
      {recent.map((id) => {
        const item = entries.find(({ entry }) => entry.id === id);
        if (!item) return null;
        const active =
          activeTool === item.toolId &&
          (activeEntries[item.toolId] ??
            entries.find((e) => e.toolId === item.toolId)?.entry.id) === id;
        const label = `${item.name} · ${item.collection}`;
        const className = cn(
          "hover:bg-muted focus-visible:ring-ring flex min-h-12 w-full lg:min-h-9 items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-[13px] focus-visible:ring-2",
          active
            ? "border-brand-primary/30 bg-brand-primary/14 text-foreground"
            : "text-sidebar-foreground border-transparent",
          collapsed && "justify-center px-0"
        );
        const content = (
          <>
            {iconForTool(item.toolId, "size-3.5 shrink-0")}
            {!collapsed && (
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
            )}
          </>
        );
        return collapsed ? (
          <Tooltip key={id}>
            <TooltipTrigger
              aria-label={label}
              aria-pressed={active}
              className={className}
              onClick={() => onSelect(item.toolId, id)}
            >
              {content}
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        ) : (
          <button
            key={id}
            type="button"
            title={label}
            aria-pressed={active}
            className={className}
            onClick={() => onSelect(item.toolId, id)}
          >
            {content}
          </button>
        );
      })}
    </section>
  );
}
