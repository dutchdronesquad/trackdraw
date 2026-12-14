import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { useTranslations } from "use-intl";
import type { InspectorProps } from "@/components/inspector/Inspector";
import { usePersistentBoolean } from "@/hooks/usePersistentBoolean";
import { cn } from "@/lib/utils";

const Inspector = browserLazy<InspectorProps>(
  createClientOnlyFn(() => import("@/components/inspector/Inspector")),
  {}
);

const INSPECTOR_COLLAPSED_STORAGE_KEY = "trackdraw.inspectorCollapsed";

export function DesktopInspectorPanel({
  onResumeSelectedPath,
}: {
  onResumeSelectedPath?: (shapeId: string) => void;
}) {
  const t = useTranslations("editor.desktopInspectorPanel");
  const [collapsed, setCollapsed] = usePersistentBoolean(
    INSPECTOR_COLLAPSED_STORAGE_KEY
  );

  return (
    <aside
      id="desktop-inspector-panel"
      aria-label={t("ariaLabel")}
      className={cn(
        "border-border/80 bg-card/95 hidden min-h-0 shrink-0 flex-col overflow-hidden border-l backdrop-blur transition-[width] duration-200 ease-out lg:flex",
        collapsed ? "w-12" : "w-85"
      )}
    >
      {collapsed ? (
        <>
          <div className="border-border/60 flex h-11 shrink-0 items-center justify-center border-b px-2">
            <button
              type="button"
              aria-controls="desktop-inspector-panel"
              aria-expanded={false}
              aria-label={t("expandTooltip")}
              title={t("expandTooltip")}
              onClick={() => setCollapsed(false)}
              className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-8 items-center justify-center rounded-md transition-colors"
            >
              <PanelRightOpen className="size-4" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-start justify-center overflow-hidden px-2 py-4">
            <span className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase [writing-mode:vertical-rl]">
              {t("verticalLabel")}
            </span>
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Inspector
            headerAction={
              <button
                type="button"
                aria-controls="desktop-inspector-panel"
                aria-expanded
                aria-label={t("collapseTooltip")}
                title={t("collapseTooltip")}
                onClick={() => setCollapsed(true)}
                className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-8 items-center justify-center rounded-md transition-colors"
              >
                <PanelRightClose className="size-4" />
              </button>
            }
            onResumeSelectedPath={onResumeSelectedPath}
          />
        </div>
      )}
    </aside>
  );
}
