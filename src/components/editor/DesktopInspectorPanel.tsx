import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useTranslations } from "use-intl";
import type { InspectorProps } from "@/components/inspector/Inspector";

const Inspector = browserLazy<InspectorProps>(
  createClientOnlyFn(() => import("@/components/inspector/Inspector")),
  {}
);

export function DesktopInspectorPanel(props: InspectorProps) {
  const t = useTranslations("editor.desktopInspectorPanel");
  return (
    <aside
      id="desktop-inspector-panel"
      aria-label={t("ariaLabel")}
      className={
        props.collapsed
          ? "bg-card hidden w-11 shrink-0 border-l lg:block"
          : "border-border/80 bg-card/95 hidden min-h-0 w-96 shrink-0 overflow-hidden border-l backdrop-blur lg:block"
      }
    >
      <Inspector {...props} />
    </aside>
  );
}
