import {
  Folder,
  LayoutList,
  Route,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import { cn } from "@/lib/utils";

export type InspectorPanel = "project" | "layout" | "race";

export function InspectorRail({
  panel,
  collapsed,
  onToggle,
  onOpen,
}: {
  panel: InspectorPanel;
  collapsed: boolean;
  onToggle: () => void;
  onOpen: (next: InspectorPanel) => void;
}) {
  const t = useTranslations("inspector");
  const common = useTranslations("common");
  const desktop = useTranslations("editor.desktopInspectorPanel");
  const items = [
    { id: "project", label: common("labels.project"), icon: Folder },
    { id: "layout", label: t("tabs.layout"), icon: LayoutList },
    { id: "race", label: t("polyline.sectionTitle"), icon: Route },
  ] as const;
  const toggleLabel = collapsed
    ? desktop("expandTooltip")
    : desktop("collapseTooltip");
  const button =
    "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring flex size-9 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-hidden";
  return (
    <div className="border-border bg-sidebar flex w-12 shrink-0 flex-col items-center gap-1 border-l py-2">
      <div
        role="toolbar"
        tabIndex={-1}
        aria-orientation="vertical"
        aria-label={t("tabs.ariaLabel")}
        className="flex flex-col gap-1"
        onKeyDown={(event) => {
          const buttons = event.currentTarget.querySelectorAll("button");
          const index = Array.from(buttons).indexOf(
            event.target as HTMLButtonElement
          );
          if (index < 0) return;
          const key = event.key;
          if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;
          event.stopPropagation();
          event.preventDefault();
          const next =
            key === "Home"
              ? 0
              : key === "End"
                ? buttons.length - 1
                : (index + (key === "ArrowDown" ? 1 : -1) + buttons.length) %
                  buttons.length;
          buttons[next].focus();
        }}
      >
        {items.map(({ id, label, icon: Icon }) => {
          const active = !collapsed && id === panel;
          return (
            <Tooltip key={id} delayDuration={400}>
              <TooltipTrigger
                type="button"
                aria-label={label}
                aria-pressed={active}
                id={"inspector-tab-" + id}
                tabIndex={panel === id ? 0 : -1}
                className={cn(
                  button,
                  "relative",
                  active &&
                    "bg-muted text-foreground before:bg-foreground before:absolute before:-left-1.5 before:h-5 before:w-[3px] before:rounded-r"
                )}
                onClick={() => onOpen(id)}
              >
                <Icon className="size-4" />
              </TooltipTrigger>
              <TooltipContent side="left">{label}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      <Tooltip>
        <TooltipTrigger
          type="button"
          className={cn(button, "mt-auto")}
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          aria-controls="desktop-inspector-panel"
          onClick={onToggle}
        >
          {collapsed ? (
            <PanelRightOpen className="size-4" />
          ) : (
            <PanelRightClose className="size-4" />
          )}
        </TooltipTrigger>
        <TooltipContent side="left">{toggleLabel}</TooltipContent>
      </Tooltip>
    </div>
  );
}
