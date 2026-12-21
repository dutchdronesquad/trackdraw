import { memo } from "react";
import { createClientOnlyFn } from "@tanstack/react-start";

import { browserLazy } from "@/lib/browser-lazy";
import { useTranslations } from "use-intl";
import type { InspectorProps } from "@/components/inspector/Inspector";

const Inspector = browserLazy<InspectorProps>(
  createClientOnlyFn(() => import("@/components/inspector/Inspector")),
  {}
);

export const DesktopInspectorPanel = memo(function DesktopInspectorPanel(
  props: InspectorProps
) {
  const t = useTranslations("editor.desktopInspectorPanel");
  return (
    <aside
      id="desktop-inspector-panel"
      aria-label={t("ariaLabel")}
      className={
        props.collapsed
          ? "relative z-10 hidden min-h-0 w-12 shrink-0 lg:block"
          : "relative z-10 hidden min-h-0 w-92 shrink-0 lg:block"
      }
    >
      <Inspector {...props} />
    </aside>
  );
});
