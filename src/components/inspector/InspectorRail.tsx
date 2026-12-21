import {
  ListChecks,
  Folder,
  LayoutList,
  Route,
  PanelRightClose,
} from "lucide-react";
import { useTranslations } from "use-intl";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/AppTooltip";
import { cn } from "@/lib/utils";

export type InspectorPanel = "project" | "layout" | "race" | "check";

export function InspectorRail({
  panel,
  collapsed,
  onToggle,
  onOpen,
  count,
}: {
  count?: number;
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
    ...(count === undefined
      ? []
      : [
          {
            id: "check" as const,
            label: count
              ? t("trackCheck.badge", { count })
              : t("trackCheck.title"),
            icon: ListChecks,
          },
        ]),
  ] as const;
  const toggleLabel = collapsed
    ? desktop("expandTooltip")
    : desktop("collapseTooltip");
  const button =
    "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring flex size-9 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-hidden";
  return (
    <div className="border-border bg-sidebar relative flex w-12 shrink-0 flex-col items-center gap-1 border-l py-2">
      <div
        role="toolbar"
        tabIndex={-1}
        aria-orientation="vertical"
        aria-label={t("tabs.ariaLabel")}
        className="relative flex flex-col gap-1"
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
        <span
          aria-hidden="true"
          className={cn(
            "bg-muted before:bg-foreground pointer-events-none absolute inset-x-0 top-0 h-9 rounded-md before:absolute before:top-2 before:-left-1.5 before:h-5 before:w-[3px] before:rounded-r motion-safe:transition-[translate,opacity] motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]",
            panel === "layout" && "translate-y-10",
            panel === "race" && "translate-y-20",
            panel === "check" && "translate-y-32",
            collapsed && "opacity-0"
          )}
        />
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
                  id === "check" &&
                    "before:bg-border mt-2 before:absolute before:inset-x-2 before:-top-1.5 before:h-px",
                  active && "text-foreground"
                )}
                onClick={() => onOpen(id)}
              >
                {id === "check" && !!count && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 right-0 min-w-4 rounded-full bg-amber-400 px-1 text-[10px] leading-4 font-semibold text-slate-950"
                  >
                    {count}
                  </span>
                )}
                <Icon
                  className={cn(
                    "size-4 motion-safe:transition-transform motion-safe:duration-150",
                    active && "scale-110"
                  )}
                />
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
          <PanelRightClose
            className={cn(
              "size-4 motion-safe:transition-transform motion-safe:duration-200",
              collapsed && "-scale-x-100"
            )}
          />
        </TooltipTrigger>
        <TooltipContent side="left">{toggleLabel}</TooltipContent>
      </Tooltip>
    </div>
  );
}
